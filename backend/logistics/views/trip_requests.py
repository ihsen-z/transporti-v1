"""
Return-trip structured requests (Sprint 3 — pivot core, decision D5).

Client → sends a structured request (goods, photos, proposed client total,
payment method) on a PUBLISHED return trip.
Transporter (trip owner) → accepts / rejects / counters.
Acceptance closes the trip (D12 unitaire) and enters the D3 payment flow at
the RETURN_TRIP commission rate (D13, 8%).
"""
import logging
from functools import partial

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from users.permissions import RequireRole
from ..expiration import refus_si_expire
from ..verrous import verrouiller_demande
from ..models import TransportJob, Offer, ReturnTripRequest
from ..serializers import (
    ReturnTripRequestSerializer, ReturnTripRequestCreateSerializer,
    TransportJobDetailSerializer,
)
from ..acceptance_messages import client_next_step, transporter_next_step


from messaging.system_messages import montant_lisible


logger = logging.getLogger('transporti')


def _notify(user, notif_type, title, message, metadata=None):
    """Notifie sans jamais faire échouer l'action : l'échec est journalisé."""
    try:
        from notifications.services import notify
        notify(user=user, notification_type=notif_type, title=title,
               message=message, metadata=metadata or {})
    except Exception:
        logger.exception(
            'TRIP_REQUEST_NOTIFICATION_FAILED: type=%s user_id=%s',
            notif_type, getattr(user, 'id', None),
        )


def _notify_apres_commit(user, notif_type, title, message, metadata=None):
    """Même notification, envoyée APRÈS l'enregistrement de la transaction.

    Dans une vue qui tient la mission verrouillée, la notification (et son
    push, jusqu'à 10 s par appareil) ne doit ni retenir le verrou, ni partir
    pour une action finalement annulée. Hors transaction, elle part tout de
    suite. Les textes sont déjà calculés ici : rien ne dépend d'un état
    ultérieur.
    """
    transaction.on_commit(partial(_notify, user, notif_type, title, message, metadata))


class JobTripRequestsView(APIView):
    """
    POST /api/jobs/{job_id}/requests/  — client sends a structured request
    GET  /api/jobs/{job_id}/requests/  — trip owner lists received requests
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, job_id):
        job = get_object_or_404(TransportJob, id=job_id, is_return_trip=True)
        if job.owner_id != request.user.id:
            return Response(
                {'error': "Seul le propriétaire du trajet peut consulter les demandes reçues."},
                status=status.HTTP_403_FORBIDDEN
            )
        requests_qs = job.trip_requests.select_related('client').order_by('-created_at')
        return Response({
            'count': requests_qs.count(),
            'results': ReturnTripRequestSerializer(requests_qs, many=True).data,
        })

    def post(self, request, job_id):
        if getattr(request.user, 'role', None) != 'CLIENT':
            return Response(
                {'error': 'Seuls les clients peuvent envoyer une demande sur un trajet retour.'},
                status=status.HTTP_403_FORBIDDEN
            )
        job = get_object_or_404(TransportJob, id=job_id, is_return_trip=True)

        if job.status != TransportJob.Status.PUBLISHED:
            return Response(
                {'error': "Ce trajet n'est plus disponible."},
                status=status.HTTP_400_BAD_REQUEST
            )
        expire = refus_si_expire(job)
        if expire:
            return expire
        if job.trip_requests.filter(
            client=request.user, status__in=['PENDING', 'COUNTERED']
        ).exists():
            return Response(
                {'error': 'Vous avez déjà une demande en cours sur ce trajet.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Le trajet est passe en contexte : le serializer confronte le poids
        # demande a la capacite que ce trajet annonce (lot 6.1).
        serializer = ReturnTripRequestCreateSerializer(
            data=request.data, context={'job': job}
        )
        serializer.is_valid(raise_exception=True)
        trip_request = serializer.save(job=job, client=request.user)

        _notify(
            job.owner, 'TRIP_REQUEST_RECEIVED',
            'Nouvelle demande sur votre trajet retour',
            f"{request.user.first_name} propose {montant_lisible(trip_request.proposed_price)} TND "
            f"pour votre trajet {job.pickup_governorate} → {job.dropoff_governorate}.",
            {
                'job_id': job.id, 'request_id': trip_request.id,
                # Clé et valeurs pour écrire la notification dans la langue de
                # l'application ; le texte ci-dessus reste le repli.
                'i18n': 'REQUEST_RECEIVED',
                'name': request.user.first_name,
                'amount': str(trip_request.proposed_price),
                'from': job.pickup_governorate, 'to': job.dropoff_governorate,
            },
        )

        return Response({
            'message': 'Demande envoyée. Le transporteur va vous répondre.',
            'request': ReturnTripRequestSerializer(trip_request).data,
        }, status=status.HTTP_201_CREATED)


class MyTripRequestsView(generics.ListAPIView):
    """GET /api/trip-requests/my/ — client's sent requests."""
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]
    serializer_class = ReturnTripRequestSerializer

    def get_queryset(self):
        return ReturnTripRequest.objects.filter(
            client=self.request.user
        ).select_related('job', 'client').order_by('-created_at')


class ReceivedTripRequestsView(generics.ListAPIView):
    """
    GET /api/trip-requests/received/ — toutes les demandes reçues par un
    transporteur, tous ses trajets retour confondus.

    T2.1 (lot 2). Jusqu'ici les demandes n'étaient lisibles que trajet par
    trajet (`GET jobs/<id>/requests/`) : un transporteur avec trois retours en
    ligne devait visiter trois écrans pour savoir ce qui attendait sa décision.
    Le pendant côté client (`trip-requests/my/`) existait déjà ; ce vis-à-vis
    manquait.

    Filtre optionnel `?status=` — une valeur ou plusieurs séparées par des
    virgules. Sans paramètre, tout est renvoyé, du plus récent au plus ancien.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]
    serializer_class = ReturnTripRequestSerializer

    def get_queryset(self):
        # `job__owner` et non une jointure par les offres : sur un trajet
        # retour, le transporteur est le PROPRIÉTAIRE du job, et le client
        # n'y est rattaché que par sa demande.
        queryset = ReturnTripRequest.objects.filter(
            job__owner=self.request.user,
            job__is_return_trip=True,
        ).select_related('job', 'client')

        demandes = self.request.query_params.get('status')
        if demandes:
            statuts = [s.strip().upper() for s in demandes.split(',') if s.strip()]
            # On valide contre les statuts connus plutôt que de passer la
            # valeur brute : un statut inexistant renverrait une liste vide
            # silencieuse, indistinguable d'une absence de demandes.
            valides = {choix[0] for choix in ReturnTripRequest.Status.choices}
            inconnus = [s for s in statuts if s not in valides]
            if inconnus:
                raise ValidationError({
                    'status': f"Statut inconnu : {', '.join(inconnus)}. "
                              f"Valeurs admises : {', '.join(sorted(valides))}."
                })
            queryset = queryset.filter(status__in=statuts)

        return queryset.order_by('-created_at')


def reject_other_requests(job, keep_id):
    """Refuse les demandes encore ouvertes d'un trajet qui vient d'être pris.

    Sert aux deux chemins de réservation : demande acceptée et réservation
    immédiate. `keep_id` est la demande retenue, qu'on ne touche pas.
    """
    others = list(
        job.trip_requests.filter(status__in=['PENDING', 'COUNTERED']).exclude(id=keep_id)
    )
    job.trip_requests.filter(id__in=[o.id for o in others]).update(
        status=ReturnTripRequest.Status.REJECTED,
        response_message='Le trajet a été réservé par un autre client.',
    )
    # Les perdants sont prévenus une fois la réservation enregistrée.
    for other in others:
        _notify_apres_commit(
            other.client, 'TRIP_REQUEST_REJECTED',
            'Trajet plus disponible',
            'Le trajet retour a été réservé par un autre client.',
            {'job_id': job.id, 'request_id': other.id, 'i18n': 'REQUEST_TAKEN'},
        )


def _accept_request(request_obj, client_total):
    """
    Shared acceptance path (transporter accepts / client accepts counter).
    Runs inside an atomic transaction with the job row locked.
    Returns (offer, error_response).
    """
    from decimal import Decimal
    from payments.services import derive_net_from_total, get_commission_rate
    from payments.models import Booking

    job = TransportJob.objects.select_for_update().get(id=request_obj.job_id)
    if job.status != TransportJob.Status.PUBLISHED:
        return None, Response(
            {'error': "Ce trajet n'est plus disponible."},
            status=status.HTTP_400_BAD_REQUEST
        )
    expire = refus_si_expire(job)
    if expire:
        return None, expire

    total = Decimal(str(client_total))
    commission, price_net = derive_net_from_total(job.job_type, total, is_return_trip=True)

    offer = Offer.objects.create(
        job=job,
        transporter=job.owner,
        status=Offer.Status.ACCEPTED,
        total_price=total,
        price_net=price_net,
        commission_amount=commission,
        message=f"Demande structurée #{request_obj.id} acceptée — {request_obj.description[:120]}",
        valid_until=timezone.now() + timezone.timedelta(days=7),
    )

    from payments.debt import cod_max_amount
    COD_MAX = cod_max_amount()
    # update_or_create : un contrat resté d'une réservation précédente (trajet
    # republié) est remplacé, jamais réutilisé avec l'ancien prix.
    Booking.objects.update_or_create(
        job=job,
        defaults={
            'accepted_offer': offer,
            'final_price': total,
            'commission_rate': get_commission_rate(job.job_type, is_return_trip=True),
            'payment_method': request_obj.payment_method,
            'cod_allowed': total <= COD_MAX,
        }
    )

    # D3: MATCHED until payment secured (digital) or transporter confirm (COD)
    job.status = TransportJob.Status.MATCHED
    job.save()

    request_obj.status = ReturnTripRequest.Status.ACCEPTED
    request_obj.save()

    # D12 unitaire: the trip is closed — reject all other pending requests
    reject_other_requests(job, keep_id=request_obj.id)

    # Conversation : les participants sont resynchronisés depuis la demande
    # ACCEPTED (messaging.services.sync_conversation_participants). Elle fait
    # partie de l'état de la mission, donc de la transaction ; la fonction
    # ouvre son propre point de sauvegarde, un échec ne casse pas le reste.
    try:
        from messaging.services import get_or_create_conversation
        get_or_create_conversation(job)
    except Exception:
        logger.exception('REQUEST_ACCEPTED_CONVERSATION_FAILED: job_id=%s', job.id)

    # Le message d'annonce, lui, part après l'enregistrement.
    transaction.on_commit(
        partial(_annoncer_acceptation, job, total, request_obj.payment_method)
    )

    return offer, None


def _annoncer_acceptation(job, total, methode):
    """Écrit dans la conversation que la demande est acceptée.

    Appelée après l'enregistrement. Un échec ici ne remet pas l'acceptation
    en cause : il est journalisé, pas propagé.
    """
    try:
        from messaging.services import send_system_message
        from messaging.system_messages import etape_suivante, libelle_paiement
        send_system_message(
            job,
            f"Demande acceptée — Trajet retour réservé.\n"
            f"Montant : {montant_lisible(total)} TND, {libelle_paiement(methode)}\n"
            f"{etape_suivante(methode)}",
            actor=None,
            code=f'REQUEST_ACCEPTED_{methode}',
            params={'amount': str(total)},
        )
    except Exception:
        logger.exception('REQUEST_ACCEPTED_MESSAGE_FAILED: job_id=%s', job.id)


class TripRequestRespondView(APIView):
    """
    POST /api/trip-requests/{id}/respond/
    Body: { "action": "accept" | "reject" | "counter",
            "counter_price"?: decimal, "message"?: str }
    Trip owner (transporter) responds to a structured request.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    @transaction.atomic
    def post(self, request, request_id):
        # Mission verrouillée avant la demande (voir logistics/verrous.py).
        trip_request = verrouiller_demande(request_id)
        if trip_request.job.owner_id != request.user.id:
            return Response(
                {'error': "Vous n'êtes pas le propriétaire de ce trajet."},
                status=status.HTTP_403_FORBIDDEN
            )
        if trip_request.status != ReturnTripRequest.Status.PENDING:
            return Response(
                {'error': f"Cette demande n'est plus en attente (statut : {trip_request.status})."},
                status=status.HTTP_400_BAD_REQUEST
            )

        action = str(request.data.get('action', '')).lower()
        message = str(request.data.get('message', '')).strip()[:500]

        # Au-delà du plafond de dette, refuser reste possible ; s'engager non.
        # KYC obligatoire d'abord (403 KYC_REQUIRED), dette ensuite.
        if action in ('accept', 'counter'):
            from ..kyc import ensure_transporter_verified
            ensure_transporter_verified(request.user)
            from payments.debt import ensure_transporter_can_engage
            ensure_transporter_can_engage(request.user)

        if action == 'reject':
            trip_request.status = ReturnTripRequest.Status.REJECTED
            trip_request.response_message = message
            trip_request.save()
            _notify_apres_commit(
                trip_request.client, 'TRIP_REQUEST_REJECTED',
                'Demande refusée',
                'Le transporteur a refusé votre demande.' + (f' Motif : {message}' if message else ''),
                {
                    'job_id': trip_request.job_id, 'request_id': trip_request.id,
                    'i18n': 'REQUEST_REJECTED', 'note': message or '',
                },
            )
            return Response({'status': 'rejected', 'message': 'Demande refusée.'})

        if action == 'counter':
            expire = refus_si_expire(trip_request.job)
            if expire:
                return expire
            from decimal import Decimal, InvalidOperation
            try:
                counter = Decimal(str(request.data.get('counter_price', '')))
            except (InvalidOperation, TypeError):
                return Response({'counter_price': ['Montant invalide.']}, status=status.HTTP_400_BAD_REQUEST)
            if counter <= 0:
                return Response({'counter_price': ['Le montant doit être supérieur à 0.']}, status=status.HTTP_400_BAD_REQUEST)
            from payments.debt import cod_max_amount
            COD_MAX = cod_max_amount()
            if trip_request.payment_method == 'COD' and counter > COD_MAX:
                return Response(
                    {'counter_price': [f'Paiement à la livraison limité à {COD_MAX} TND.']},
                    status=status.HTTP_400_BAD_REQUEST
                )
            trip_request.status = ReturnTripRequest.Status.COUNTERED
            trip_request.counter_price = counter
            trip_request.response_message = message
            trip_request.save()
            _notify_apres_commit(
                trip_request.client, 'TRIP_REQUEST_COUNTERED',
                'Contre-proposition du transporteur',
                f'Le transporteur propose {montant_lisible(counter)} TND.' + (f' « {message} »' if message else ''),
                {
                    'job_id': trip_request.job_id, 'request_id': trip_request.id,
                    'i18n': 'REQUEST_COUNTERED', 'amount': str(counter), 'note': message or '',
                },
            )
            return Response({'status': 'countered', 'message': 'Contre-proposition envoyée au client.'})

        if action == 'accept':
            offer, error = _accept_request(trip_request, trip_request.proposed_price)
            if error:
                return error
            trip_request.job.refresh_from_db()
            _notify_apres_commit(
                trip_request.client, 'TRIP_REQUEST_ACCEPTED',
                'Demande acceptée !',
                f'Le transporteur a accepté votre demande ({montant_lisible(trip_request.proposed_price)} TND). '
                + client_next_step(trip_request.payment_method),
                {
                    'job_id': trip_request.job_id, 'request_id': trip_request.id,
                    'i18n': f'REQUEST_ACCEPTED_{trip_request.payment_method}',
                    'amount': str(trip_request.proposed_price),
                },
            )
            return Response({
                'status': 'accepted',
                'message': 'Demande acceptée. ' + transporter_next_step(trip_request.payment_method),
                'job': TransportJobDetailSerializer(
                    trip_request.job, context={'request': request}
                ).data,
            })

        return Response(
            {'error': 'Action invalide. Utilisez "accept", "reject" ou "counter".'},
            status=status.HTTP_400_BAD_REQUEST
        )


class TripRequestAcceptCounterView(APIView):
    """
    POST /api/trip-requests/{id}/accept-counter/
    Client accepts the transporter's counter-proposal → same acceptance path
    at the countered price.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]

    @transaction.atomic
    def post(self, request, request_id):
        # Mission verrouillée avant la demande (voir logistics/verrous.py).
        trip_request = verrouiller_demande(request_id)
        if trip_request.client_id != request.user.id:
            return Response({'error': "Cette demande ne vous appartient pas."}, status=status.HTTP_403_FORBIDDEN)
        if trip_request.status != ReturnTripRequest.Status.COUNTERED or trip_request.counter_price is None:
            return Response(
                {'error': 'Aucune contre-proposition à accepter sur cette demande.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Transporteur non vérifié (KYC), refusé, suspendu ou au-delà du
        # plafond de dette : même réponse neutre au client, sans la raison.
        from payments.debt import transporter_unavailable_response
        from ..kyc import transporter_can_be_booked
        if not transporter_can_be_booked(trip_request.job.owner):
            return transporter_unavailable_response()

        offer, error = _accept_request(trip_request, trip_request.counter_price)
        if error:
            return error
        trip_request.job.refresh_from_db()

        _notify_apres_commit(
            trip_request.job.owner, 'TRIP_REQUEST_ACCEPTED',
            'Contre-proposition acceptée',
            f'Le client a accepté votre contre-proposition ({montant_lisible(trip_request.counter_price)} TND).',
            {
                'job_id': trip_request.job_id, 'request_id': trip_request.id,
                'i18n': 'COUNTER_ACCEPTED', 'amount': str(trip_request.counter_price),
            },
        )
        return Response({
            'status': 'accepted',
            'message': 'Contre-proposition acceptée. ' + client_next_step(trip_request.payment_method),
            'job': TransportJobDetailSerializer(
                trip_request.job, context={'request': request}
            ).data,
        })


class TripRequestCancelView(APIView):
    """POST /api/trip-requests/{id}/cancel/ — client withdraws a pending request."""
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]

    def post(self, request, request_id):
        trip_request = get_object_or_404(ReturnTripRequest, id=request_id, client=request.user)
        if trip_request.status not in (ReturnTripRequest.Status.PENDING, ReturnTripRequest.Status.COUNTERED):
            return Response(
                {'error': 'Cette demande ne peut plus être annulée.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        trip_request.status = ReturnTripRequest.Status.CANCELLED
        trip_request.save()
        return Response({'status': 'cancelled', 'message': 'Demande annulée.'})
