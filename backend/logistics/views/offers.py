"""Offer views: creation, listing, acceptance, withdrawal and counter-offers."""
import logging
from functools import partial

from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from django.http import Http404
from django.shortcuts import get_object_or_404

from ..models import TransportJob, Offer, ReturnTripRequest
from ..acceptance_messages import client_next_step
from ..serializers import (
    OfferCreateSerializer, OfferListSerializer, OfferDetailSerializer,
    OfferAcceptSerializer, TransportJobDetailSerializer,
)
from users.permissions import RequireRole


class JobOffersView(generics.ListAPIView):
    """
    GET /api/jobs/{job_id}/offers/
    The OWNER views offers on their own job — whatever their role.
    (C9 audit fix: a transporter owning a return trip was rejected by the
    CLIENT role gate and saw a misleading 403.)

    Exception étroite pour les trajets retour : le propriétaire est alors le
    TRANSPORTEUR, et le client qui vient de voir sa demande acceptée doit
    pouvoir lire l'offre correspondante pour la payer. Sans cela l'écran
    /jobs/<id>/book lui répondait 404 et le paiement était inatteignable — la
    négociation aboutissait sans pouvoir se conclure.

    Cette exception ne donne accès qu'aux offres ACCEPTÉES, et seulement au
    client dont la demande sur ce trajet a été acceptée : les offres
    concurrentes des autres transporteurs restent invisibles.
    """
    permission_classes = [IsAuthenticated]
    serializer_class = OfferListSerializer

    def get_queryset(self):
        job_id = self.kwargs['job_id']
        job = get_object_or_404(TransportJob, id=job_id)

        # `offres_pour_liste` charge avec la liste tout ce qu'une ligne
        # affiche du transporteur (note, missions livrées, profil) : pas de
        # requête par offre.
        from ..requetes_listes import offres_pour_liste

        if job.owner_id == self.request.user.id:
            return offres_pour_liste(
                Offer.objects.filter(job=job)
            ).order_by('-created_at')

        client_a_ete_accepte = ReturnTripRequest.objects.filter(
            job=job,
            client=self.request.user,
            status=ReturnTripRequest.Status.ACCEPTED,
        ).exists()
        if not client_a_ete_accepte:
            # Même réponse que pour un trajet inexistant : ne pas révéler
            # qu'il existe et appartient à quelqu'un d'autre.
            raise Http404

        return offres_pour_liste(
            Offer.objects.filter(job=job, status=Offer.Status.ACCEPTED)
        ).order_by('-created_at')


class OfferCreateView(generics.CreateAPIView):
    """
    POST /api/offers/
    Verified transporter submits an offer.
    """
    # Le KYC est contrôlé dans OfferCreateSerializer.validate (logistics/kyc.py) :
    # même refus 403 KYC_REQUIRED que les autres engagements, dérogation admin
    # comprise. L'ancienne permission RequireVerification renvoyait un 403
    # générique, sans code exploitable par l'application.
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]
    serializer_class = OfferCreateSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            offer = serializer.save()
            return Response({
                'message': 'Offer submitted successfully.',
                'offer': OfferDetailSerializer(offer).data
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class OfferMyListView(generics.ListAPIView):
    """
    GET /api/offers/my/
    Transporter views their own offers.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]
    serializer_class = OfferListSerializer

    def get_queryset(self):
        # Voir requetes_listes.py : note, missions livrées et profil du
        # transporteur arrivent avec la liste.
        from ..requetes_listes import offres_pour_liste
        queryset = offres_pour_liste(
            Offer.objects.filter(transporter=self.request.user)
        ).order_by('-created_at')

        status_param = self.request.query_params.get('status')
        if status_param:
            valid_statuses = {choice[0] for choice in Offer.Status.choices}
            if status_param in valid_statuses:
                queryset = queryset.filter(status=status_param)
        return queryset


logger = logging.getLogger('transporti')


def _annoncer_offre_acceptee(job, offer, losing_offers, payment_method, client):
    """Suites d'une offre acceptée : perdants, conversation, e-mail, notification.

    Appelée après l'enregistrement : rien n'est annoncé si l'acceptation est
    annulée, et un serveur d'e-mail lent ne retient plus le verrou de la
    mission. `losing_offers` a été relevé avant que les offres ne passent à
    REJECTED. Chaque échec est journalisé, jamais propagé.
    """
    # E1: notify_offer_rejected existed but had no caller — audit bug n°6.
    for losing in losing_offers:
        try:
            from notifications.services import notify_offer_rejected
            notify_offer_rejected(losing)
        except Exception:
            logger.exception('OFFER_REJECTED_NOTIFICATION_FAILED: offer_id=%s', losing.id)

    try:
        from messaging.services import send_system_message
        transporter_name = f"{offer.transporter.first_name} {offer.transporter.last_name}".strip()
        if payment_method == 'DIGITAL':
            next_step = "Prochaine étape : le client procède au paiement sécurisé pour démarrer la mission."
            payment_label = "Paiement en ligne sécurisé"
        else:
            next_step = "Prochaine étape : le transporteur confirme le démarrage (paiement en espèces à la livraison)."
            payment_label = "Paiement en espèces à la livraison"
        send_system_message(
            job,
            f"Offre acceptée — Mission assignée.\n"
            f"Transporteur : {transporter_name}\n"
            f"Montant : {offer.total_price} TND\n"
            f"Mode de paiement : {payment_label}\n"
            f"{next_step}\n"
            f"Réservation : /booking/{job.id}\n"
            f"Vous pouvez désormais échanger librement.",
            actor=client,
            code=f'OFFER_ACCEPTED_{payment_method}',
            params={'name': transporter_name, 'amount': str(offer.total_price)},
        )
    except Exception:
        logger.exception('OFFER_ACCEPTED_MESSAGE_FAILED: job_id=%s', job.id)

    try:
        from notifications.emails import notify_offer_accepted as email_offer_accepted
        email_offer_accepted(offer)
    except Exception:
        logger.exception('OFFER_ACCEPTED_EMAIL_FAILED: offer_id=%s', offer.id)

    # DB notification (P0 Fix — makes notifications page alive)
    try:
        from notifications.services import notify_offer_accepted as db_notify_accepted
        db_notify_accepted(offer)
    except Exception:
        logger.exception('OFFER_ACCEPTED_NOTIFICATION_FAILED: offer_id=%s', offer.id)


def _notifier_contre_offre(user, title, message, metadata):
    """Notification d'une contre-offre ; son échec ne bloque jamais l'action."""
    try:
        from notifications.services import create_notification
        create_notification(
            user=user, title=title, message=message, category="JOB", metadata=metadata,
        )
    except Exception:
        logger.exception(
            'COUNTER_OFFER_NOTIFICATION_FAILED: offer_id=%s', metadata.get('offer_id'),
        )


class OfferAcceptView(generics.GenericAPIView):
    """
    POST /api/offers/{offer_id}/accept/
    Client accepts an offer on their job.
    Triggers atomic state transition + escrow creation.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]
    serializer_class = OfferAcceptSerializer

    @transaction.atomic
    def post(self, request, offer_id):
        # Validate body
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Toujours présent : le serializer fournit le défaut (COD en mode
        # « espèces seules ») et refuse DIGITAL quand le paiement en ligne est coupé.
        payment_method = serializer.validated_data['payment_method']

        # Mission verrouillée avant l'offre (voir logistics/verrous.py) : deux
        # acceptations simultanées passent l'une après l'autre au lieu de se
        # bloquer mutuellement.
        from django.http import Http404
        from ..verrous import verrouiller_offre
        try:
            offer, job = verrouiller_offre(offer_id)
        except Http404:
            return Response(
                {'error': 'Offer not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Verify client owns the job
        if job.owner != request.user:
            return Response(
                {'error': 'You do not own this job.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Verify job is PUBLISHED
        if job.status != TransportJob.Status.PUBLISHED:
            return Response(
                {'error': f'Job is not available for booking. Current status: {job.status}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Verify offer is PENDING
        if offer.status != Offer.Status.PENDING:
            return Response(
                {'error': f'Offer is not available. Current status: {offer.status}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Transporteur non vérifié (KYC), refusé, suspendu ou au-delà du
        # plafond de dette : même réponse neutre au client, sans la raison.
        from payments.debt import transporter_unavailable_response
        from ..kyc import transporter_can_be_booked
        if not transporter_can_be_booked(offer.transporter):
            return transporter_unavailable_response()

        # COD threshold guard — réglage central (settings.COD_MAX_AMOUNT).
        from payments.debt import cod_max_amount
        COD_MAX_TND = cod_max_amount()
        if payment_method == 'COD' and offer.total_price > COD_MAX_TND:
            return Response(
                {'error': f'Montant trop élevé pour le paiement à la livraison. Maximum: {COD_MAX_TND} TND.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # === ATOMIC STATE TRANSITIONS (D3 — escrow strict) ===

        # 1. Accept this offer
        offer.status = Offer.Status.ACCEPTED
        offer.save()

        # 2. Reject all other offers on this job. Leurs auteurs sont relevés
        # ici, avant le changement de statut, et prévenus après l'enregistrement
        # (voir _annoncer_offre_acceptee).
        losing_offers = list(
            Offer.objects.filter(job=job, status=Offer.Status.PENDING)
            .exclude(id=offer.id).select_related('transporter')
        )
        Offer.objects.filter(job=job).exclude(id=offer.id).update(
            status=Offer.Status.REJECTED
        )

        # 2 bis. La négociation est close : les contre-offres encore en attente
        # sur les offres de cette mission expirent, pour qu'aucune ne puisse
        # plus modifier un prix après l'accord.
        from ..models import CounterOffer
        CounterOffer.objects.filter(
            offer__job=job, status=CounterOffer.Status.PENDING,
        ).update(status=CounterOffer.Status.EXPIRED)

        # 3. Job becomes MATCHED — IN_PROGRESS only happens once the payment
        #    is secured (escrow HELD) or the transporter confirms a COD start.
        job.status = TransportJob.Status.MATCHED
        job.save()

        # 4. Create the Booking contract (freezes price, rate and payment method)
        from payments.models import Booking
        from payments.services import get_commission_rate
        COD_MAX = COD_MAX_TND
        Booking.objects.get_or_create(
            job=job,
            defaults={
                'accepted_offer': offer,
                'final_price': offer.total_price,
                'commission_rate': get_commission_rate(job.job_type, job.is_return_trip),
                'payment_method': payment_method,
                'cod_allowed': offer.total_price <= COD_MAX,
            }
        )

        # 5. Conversation (FIX #1 + #6 + P2-02) : elle fait partie de l'état de
        # la mission assignée, donc de la transaction. La fonction ouvre son
        # propre point de sauvegarde : un échec ne casse pas l'acceptation.
        try:
            from messaging.services import get_or_create_conversation
            get_or_create_conversation(job)
        except Exception:
            logger.exception('OFFER_ACCEPTED_CONVERSATION_FAILED: job_id=%s', job.id)

        # 6. Perdants, message de conversation, e-mail et notification partent
        # APRÈS l'enregistrement.
        transaction.on_commit(partial(
            _annoncer_offre_acceptee, job, offer, losing_offers, payment_method, request.user,
        ))

        response_data = {
            'message': 'Offre acceptée. ' + client_next_step(payment_method),
            'payment_method': payment_method,
            'job': TransportJobDetailSerializer(job, context={'show_contact': True, 'request': request}).data,
            # La requête est passée pour que le client voie ses propres adresses.
            'accepted_offer': OfferDetailSerializer(offer, context={'request': request}).data
        }

        return Response(response_data)


class OfferWithdrawView(APIView):
    """
    POST /api/offers/{id}/withdraw/
    Transporter withdraws a PENDING offer.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    def post(self, request, offer_id):
        offer = get_object_or_404(Offer, id=offer_id, transporter=request.user)

        if offer.status != Offer.Status.PENDING:
            return Response({'error': 'Only PENDING offers can be withdrawn.'}, status=status.HTTP_400_BAD_REQUEST)

        offer.status = Offer.Status.WITHDRAWN
        offer.save()

        return Response({'message': 'Offer withdrawn successfully.'})


class CounterOfferCreateView(APIView):
    """
    POST /api/offers/{offer_id}/counter/
    P2-05: Client creates a counter-offer on a PENDING offer.
    Body: { "proposed_price": decimal, "message": string }
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]

    def post(self, request, offer_id):
        offer = get_object_or_404(Offer, id=offer_id)

        # Verify client owns the job
        if offer.job.owner != request.user:
            return Response(
                {'error': 'Vous ne pouvez pas contre-offrir sur cette offre.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if offer.status != Offer.Status.PENDING:
            return Response(
                {'error': 'Contre-offre possible uniquement sur une offre en attente.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        proposed_price = request.data.get('proposed_price')
        if not proposed_price:
            return Response(
                {'error': 'proposed_price requis.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            proposed_price = float(proposed_price)
            if proposed_price <= 0:
                raise ValueError
        except (ValueError, TypeError):
            return Response(
                {'error': 'Prix invalide.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Limit total counter-offers per offer (Phase 2 Go-Live audit)
        from logistics.models import CounterOffer
        total_counters = CounterOffer.objects.filter(offer=offer).count()
        if total_counters >= 3:
            return Response(
                {'error': 'Maximum 3 contre-offres par offre. Veuillez accepter, refuser ou négocier directement.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Check no pending counter-offer already exists
        if CounterOffer.objects.filter(offer=offer, status='PENDING').exists():
            return Response(
                {'error': 'Une contre-offre est déjà en attente sur cette offre.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        counter = CounterOffer.objects.create(
            offer=offer,
            proposed_price=proposed_price,
            message=request.data.get('message', ''),
        )

        # Notify transporter (vue sans transaction : part tout de suite).
        client_name = f"{request.user.first_name} {request.user.last_name}".strip()
        _notifier_contre_offre(
            offer.transporter,
            "Contre-offre reçue",
            f"{client_name} propose {proposed_price} TND pour votre offre à {offer.total_price} TND.",
            {'job_id': offer.job_id, 'offer_id': offer.id, 'counter_offer_id': counter.id},
        )

        return Response({
            'id': counter.id,
            'proposed_price': str(counter.proposed_price),
            'message': counter.message,
            'status': counter.status,
        }, status=status.HTTP_201_CREATED)


class CounterOfferRespondView(APIView):
    """
    POST /api/counter-offers/{id}/respond/
    P2-05: Transporter accepts or rejects a counter-offer.
    Body: { "action": "accept" | "reject" }
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    @transaction.atomic
    def post(self, request, counter_id):
        from logistics.models import CounterOffer
        # Contre-offre, offre et mission verrouillées : la réponse ne peut pas
        # croiser une acceptation de l'offre faite au même moment.
        # Ordre : mission, offre, contre-offre (voir logistics/verrous.py).
        from ..verrous import verrouiller_contre_offre
        counter, offer, job = verrouiller_contre_offre(counter_id)

        # Verify transporter owns the offer
        if offer.transporter != request.user:
            return Response(
                {'error': 'Cette contre-offre ne vous concerne pas.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if counter.status != CounterOffer.Status.PENDING:
            return Response(
                {'error': 'Cette contre-offre n\'est plus en attente.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Une contre-offre ne vaut que tant que l'offre se négocie encore. Une
        # fois l'offre acceptée (ou retirée, refusée), son prix est figé dans
        # le contrat : y répondre « oui » baissait le prix et la commission
        # d'une mission déjà conclue. On la clôt et on refuse.
        if offer.status != Offer.Status.PENDING or job.status != TransportJob.Status.PUBLISHED:
            counter.status = CounterOffer.Status.EXPIRED
            counter.save(update_fields=['status'])
            return Response(
                {'error': 'Cette contre-offre n\'est plus valable : l\'offre n\'est plus en négociation.',
                 'code': 'COUNTER_OFFER_EXPIRED'},
                status=status.HTTP_400_BAD_REQUEST
            )

        action = request.data.get('action', '').lower()
        if action not in ('accept', 'reject'):
            return Response(
                {'error': 'Action invalide. Utilisez "accept" ou "reject".'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if action == 'accept':
            # KYC obligatoire d'abord (403 KYC_REQUIRED), dette ensuite.
            from ..kyc import ensure_transporter_verified
            ensure_transporter_verified(request.user)
            from payments.debt import ensure_transporter_can_engage
            ensure_transporter_can_engage(request.user)

        if action == 'reject':
            counter.status = CounterOffer.Status.REJECTED
            counter.save()
            return Response({'status': 'rejected', 'message': 'Contre-offre refusée.'})

        # Accept: update offer price.
        # The counter-offer amount is the CLIENT-facing total, so derive the
        # net with the D1-consistent inverse (commission == net × rate).
        from payments.services import derive_net_from_total
        from decimal import Decimal
        new_total = counter.proposed_price
        commission, net = derive_net_from_total(offer.job.job_type, Decimal(str(new_total)), offer.job.is_return_trip)

        offer.total_price = new_total
        offer.commission_amount = commission
        offer.price_net = net
        offer.save()

        counter.status = CounterOffer.Status.ACCEPTED
        counter.save()

        # Notify client — après l'enregistrement : la mission est verrouillée
        # ici, et rien ne doit partir si la réponse est annulée. Le texte est
        # déjà calculé, rien ne dépend d'un état ultérieur.
        transporter_name = f"{request.user.first_name} {request.user.last_name}".strip()
        transaction.on_commit(partial(
            _notifier_contre_offre,
            offer.job.owner,
            "Contre-offre acceptée",
            f"{transporter_name} a accepté votre contre-offre de {new_total} TND.",
            {'job_id': offer.job_id, 'offer_id': offer.id},
        ))

        return Response({
            'status': 'accepted',
            'new_total_price': str(offer.total_price),
            'new_price_net': str(offer.price_net),
            'new_commission': str(offer.commission_amount),
            'message': 'Contre-offre acceptée. Le prix de l\'offre a été mis à jour.',
        })
