"""Return trip views: creation by transporters and direct booking by clients."""
import logging
from functools import partial

from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from django.utils import timezone
from django.shortcuts import get_object_or_404

from ..models import TransportJob, Offer
from ..serializers import (
    ReturnTripCreateSerializer, TransportJobDetailSerializer, OfferDetailSerializer,
)
from users.permissions import RequireRole
from ..acceptance_messages import client_next_step
from ..expiration import refus_si_expire
from ..cancellation import refuser_demandes_en_attente
from payments.online import (
    PAIEMENT_EN_LIGNE_INDISPONIBLE,
    default_payment_method,
    online_payment_enabled,
)


class ReturnTripCreateView(generics.CreateAPIView):
    """
    POST /api/jobs/return-trip/
    Transporter creates a return trip availability.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]
    serializer_class = ReturnTripCreateSerializer

    def create(self, request, *args, **kwargs):
        # KYC obligatoire (403 KYC_REQUIRED), puis plafond de dette.
        from ..kyc import ensure_transporter_verified
        ensure_transporter_verified(request.user)
        from payments.debt import ensure_transporter_can_engage
        ensure_transporter_can_engage(request.user)

        serializer = self.get_serializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            job = serializer.save()
            # Sprint 4 — corridor alerts: tell subscribed clients right away
            from .corridors import notify_corridor_alerts
            notify_corridor_alerts(job)

            # Sprint 5 — reverse matching (P2/P3): open classic requests on
            # this corridor the transporter can bid on right now.
            from ..serializers import TransportJobListSerializer
            matching_requests = TransportJob.objects.filter(
                status=TransportJob.Status.PUBLISHED,
                is_return_trip=False,
                scheduled_time__gte=timezone.now(),
                pickup_governorate__iexact=job.pickup_governorate or '',
                dropoff_governorate__iexact=job.dropoff_governorate or '',
            ).exclude(owner=request.user).order_by('scheduled_time')

            return Response({
                'message': 'Return trip created successfully.',
                'job': TransportJobDetailSerializer(job, context={'request': request}).data,
                'matching_requests_count': matching_requests.count(),
                'matching_requests': TransportJobListSerializer(
                    matching_requests[:5], many=True
                ).data,
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

logger = logging.getLogger('transporti')


def _annoncer_reservation(job, offer, client, proposed_price, payment_method):
    """Message de conversation, e-mail et notification d'une réservation directe.

    Appelée après l'enregistrement : rien n'est annoncé si la réservation est
    annulée, et un serveur d'e-mail lent ne retient plus le verrou du trajet.
    Un échec ici est journalisé, jamais propagé.
    """
    try:
        from messaging.services import send_system_message
        from messaging.system_messages import (
            etape_suivante, libelle_paiement, montant_lisible,
        )
        client_name = f"{client.first_name} {client.last_name}".strip()
        send_system_message(
            job,
            f"Réservation directe — Trajet retour réservé !\n"
            f"Client : {client_name}\n"
            f"Montant proposé : {montant_lisible(proposed_price)} TND, "
            f"{libelle_paiement(payment_method)}\n"
            f"{etape_suivante(payment_method)}\n"
            f"Vous pouvez désormais échanger librement.",
            actor=client,
            code=f'RETURN_TRIP_BOOKED_{payment_method}',
            params={'name': client_name, 'amount': str(proposed_price)},
        )
    except Exception:
        logger.exception('RETURN_TRIP_BOOKED_MESSAGE_FAILED: job_id=%s', job.id)

    try:
        from notifications.emails import notify_offer_accepted as email_notify
        email_notify(offer)
    except Exception:
        logger.exception('RETURN_TRIP_BOOKED_EMAIL_FAILED: job_id=%s', job.id)

    try:
        from notifications.services import notify_offer_accepted as db_notify
        db_notify(offer)
    except Exception:
        logger.exception('RETURN_TRIP_BOOKED_NOTIFICATION_FAILED: job_id=%s', job.id)


class BookReturnTripView(APIView):
    """
    POST /api/jobs/{job_id}/book-return/
    Client books a return trip directly.
    Creates offer at client's proposed price, auto-accepts, transitions to IN_PROGRESS.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]

    @transaction.atomic
    def post(self, request, job_id):
        from payments.services import derive_net_from_total

        # Ligne verrouillée jusqu'à la fin de la transaction : deux clients qui
        # réservent en même temps passent l'un après l'autre, et le second
        # relit un trajet déjà MATCHED (refusé plus bas). Sans ce verrou, les
        # deux recevaient une confirmation pour le même trajet.
        job = get_object_or_404(TransportJob.objects.select_for_update(), id=job_id)

        # --- Validations ---
        if not job.is_return_trip:
            return Response(
                {'error': 'Ce job n\'est pas un trajet retour.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # D11: instant booking is an opt-in per trip (off by default) — the
        # normal path is the structured request (POST /api/jobs/<id>/requests/).
        if not job.instant_booking:
            return Response(
                {'error': 'Ce trajet n\'accepte pas la réservation immédiate. Envoyez une demande au transporteur.',
                 'code': 'REQUEST_REQUIRED'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if job.status != TransportJob.Status.PUBLISHED:
            return Response(
                {'error': f'Ce trajet n\'est plus disponible. Statut actuel : {job.status}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        expire = refus_si_expire(job)
        if expire:
            return expire

        if job.owner == request.user:
            return Response(
                {'error': 'Vous ne pouvez pas réserver votre propre trajet.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Transporteur non vérifié (KYC), refusé, suspendu ou au-delà du
        # plafond de dette : même réponse neutre au client, sans la raison.
        from payments.debt import transporter_unavailable_response
        from ..kyc import transporter_can_be_booked
        if not transporter_can_be_booked(job.owner):
            return transporter_unavailable_response()

        # Parse request body
        proposed_price = request.data.get('proposed_price')
        payment_method = request.data.get('payment_method', default_payment_method())

        if not proposed_price:
            return Response(
                {'error': 'Le prix proposé est requis.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            from decimal import Decimal, InvalidOperation
            proposed_price = Decimal(str(proposed_price))
            # « NaN » et « Infinity » sont des Decimal valides, pas des prix.
            if not proposed_price.is_finite() or proposed_price <= 0:
                raise ValueError()
        except (ValueError, TypeError, InvalidOperation):
            return Response(
                {'error': 'Le prix proposé doit être un nombre positif.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Réservation immédiate = personne ne valide le prix côté transporteur.
        # Elle ne peut donc pas se faire en dessous du prix qu'il a annoncé
        # (sinon n'importe qui bloquait un trajet pour 0,01 TND). Pour
        # négocier, le client passe par une demande.
        if job.price_tnd_min is not None and proposed_price < job.price_tnd_min:
            return Response(
                {'error': f'Le prix minimum de ce trajet est {job.price_tnd_min} TND. '
                          'Pour proposer moins, envoyez une demande au transporteur.',
                 'code': 'PRICE_BELOW_MINIMUM'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if payment_method not in ('DIGITAL', 'COD'):
            return Response(
                {'error': 'Mode de paiement invalide. Utilisez DIGITAL ou COD.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if payment_method == 'DIGITAL' and not online_payment_enabled():
            return Response(
                {'error': PAIEMENT_EN_LIGNE_INDISPONIBLE},
                status=status.HTTP_400_BAD_REQUEST
            )

        # COD threshold guard (same as OfferAcceptView) — réglage central.
        from payments.debt import cod_max_amount
        COD_MAX_TND = cod_max_amount()
        if payment_method == 'COD' and proposed_price > COD_MAX_TND:
            return Response(
                {'error': f'Montant trop élevé pour le paiement à la livraison. Maximum : {COD_MAX_TND} TND.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # --- Create auto-offer (transporter = job.owner) ---
        # The client proposes the total they pay; derive the net with the
        # D1-consistent inverse (commission == net × rate).
        commission, price_net = derive_net_from_total(job.job_type, proposed_price, is_return_trip=True)

        offer = Offer.objects.create(
            job=job,
            transporter=job.owner,
            status=Offer.Status.ACCEPTED,
            total_price=proposed_price,
            price_net=price_net,
            commission_amount=commission,
            message=f"Réservation directe trajet retour par {request.user.first_name} {request.user.last_name}",
            valid_until=timezone.now() + timezone.timedelta(days=7),
        )

        # --- Demande ACCEPTED : c'est par elle que le client d'un trajet retour
        # est reconnu (get_job_client / get_paying_client). Sans elle, le
        # client d'une réservation directe ne voyait jamais son code de
        # livraison, et la mission ne pouvait pas être terminée.
        from ..models import ReturnTripRequest
        demande = ReturnTripRequest.objects.create(
            job=job,
            client=request.user,
            description=(request.data.get('description') or 'Réservation directe')[:1000],
            proposed_price=proposed_price,
            payment_method=payment_method,
            status=ReturnTripRequest.Status.ACCEPTED,
        )

        # Le trajet est pris : les demandes encore en attente sont refusées et
        # leurs auteurs prévenus, comme quand le transporteur accepte une demande.
        from .trip_requests import reject_other_requests
        reject_other_requests(job, keep_id=demande.id)

        # --- D3 (escrow strict): job becomes MATCHED, never IN_PROGRESS here.
        # DIGITAL → starts when the escrow is HELD (payments/initiate + verify).
        # COD → starts when the transporter confirms (confirm-start).
        job.status = TransportJob.Status.MATCHED
        job.save()

        # --- Booking contract (freezes price, rate, payment method) ---
        from payments.models import Booking
        from payments.services import get_commission_rate
        # update_or_create : un contrat resté d'une réservation précédente
        # (trajet republié) est remplacé, jamais réutilisé avec l'ancien prix.
        Booking.objects.update_or_create(
            job=job,
            defaults={
                'accepted_offer': offer,
                'final_price': offer.total_price,
                'commission_rate': get_commission_rate(job.job_type, is_return_trip=True),
                'payment_method': payment_method,
                'cod_allowed': offer.total_price <= COD_MAX_TND,
            }
        )

        # --- Conversation : elle fait partie de l'état du trajet réservé, donc
        # de la transaction. Participants synchronisés depuis la demande
        # ACCEPTED ci-dessus. La fonction ouvre son propre point de sauvegarde :
        # un échec ne casse pas la réservation.
        try:
            from messaging.services import get_or_create_conversation
            get_or_create_conversation(job)
        except Exception:
            logger.exception('RETURN_TRIP_BOOKED_CONVERSATION_FAILED: job_id=%s', job.id)

        # --- Message, e-mail et notification partent APRÈS l'enregistrement.
        transaction.on_commit(partial(
            _annoncer_reservation, job, offer, request.user, proposed_price, payment_method,
        ))

        # --- Response ---
        response_data = {
            'message': 'Trajet retour réservé. ' + client_next_step(payment_method),
            'payment_method': payment_method,
            'proposed_price': str(proposed_price),
            'job': TransportJobDetailSerializer(job, context={'show_contact': True, 'request': request}).data,
            'accepted_offer': OfferDetailSerializer(offer).data,
        }

        return Response(response_data, status=status.HTTP_201_CREATED)


class ReturnTripManageView(APIView):
    """
    PATCH  /api/jobs/{job_id}/return-trip/  — owner edits a PUBLISHED return trip
    DELETE /api/jobs/{job_id}/return-trip/  — owner removes it (soft: CANCELLED)
    C9 (audit): the missing owner lifecycle.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    def _get_own_trip(self, request, job_id):
        # Verrou : une acceptation en cours et une modification du trajet passent
        # l'une après l'autre, sinon le client serait engagé sur une autre date.
        job = get_object_or_404(
            TransportJob.objects.select_for_update(), id=job_id, is_return_trip=True)
        if job.owner_id != request.user.id:
            return None, Response(
                {'error': "Vous n'êtes pas le propriétaire de ce trajet."},
                status=status.HTTP_403_FORBIDDEN
            )
        if job.status != TransportJob.Status.PUBLISHED:
            return None, Response(
                {'error': f"Seul un trajet publié peut être modifié ou supprimé (statut : {job.status})."},
                status=status.HTTP_400_BAD_REQUEST
            )
        return job, None

    # Ce sur quoi le client s'est décidé : quand, d'où, vers où.
    CHAMPS_ENGAGEANTS = (
        'scheduled_time', 'pickup_address', 'pickup_governorate',
        'dropoff_address', 'dropoff_governorate',
    )

    @transaction.atomic
    def patch(self, request, job_id):
        from ..serializers import ReturnTripUpdateSerializer
        job, error = self._get_own_trip(request, job_id)
        if error:
            return error
        # Modifier (ou republier) un trajet, c'est s'engager à nouveau :
        # KYC obligatoire (403 KYC_REQUIRED). La suppression reste permise.
        from ..kyc import ensure_transporter_verified
        ensure_transporter_verified(request.user)
        serializer = ReturnTripUpdateSerializer(job, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        avant = [getattr(job, champ) for champ in self.CHAMPS_ENGAGEANTS]
        serializer.save()

        # Une demande porte sur un départ précis. Si le trajet change, elle est
        # close et son client prévenu : à lui de renvoyer une demande si le
        # nouveau trajet lui convient.
        fermees = 0
        if avant != [getattr(job, champ) for champ in self.CHAMPS_ENGAGEANTS]:
            fermees = refuser_demandes_en_attente(
                job,
                response_message='Le transporteur a modifié ce trajet.',
                title='Trajet modifié',
                message="Le transporteur a changé la date ou le parcours de ce trajet. "
                        "Votre demande est fermée : renvoyez-en une si le nouveau "
                        "trajet vous convient.",
                i18n='TRIP_CHANGED',
            )
        return Response({
            'message': 'Trajet retour mis à jour.',
            'closed_requests': fermees,
            'job': TransportJobDetailSerializer(job, context={'request': request}).data,
        })

    @transaction.atomic
    def delete(self, request, job_id):
        job, error = self._get_own_trip(request, job_id)
        if error:
            return error

        # Reject and notify pending structured requests
        refuser_demandes_en_attente(
            job,
            response_message='Le transporteur a retiré ce trajet.',
            title='Trajet retiré',
            message='Le transporteur a retiré le trajet retour sur lequel vous aviez une demande.',
            i18n='TRIP_WITHDRAWN',
        )

        job.status = TransportJob.Status.CANCELLED
        job.save()
        return Response({'message': 'Trajet retour supprimé.', 'status': 'CANCELLED'})
