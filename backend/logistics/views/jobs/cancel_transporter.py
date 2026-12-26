"""Annulation d'une mission par le transporteur."""
import logging
from functools import partial

from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from django.shortcuts import get_object_or_404
from ...models import TransportJob, Offer
from ...participants import get_job_client
from users.permissions import RequireRole


logger = logging.getLogger('transporti')


def _annoncer_annulation_transporteur(job, transporter, client, reason):
    """Message de conversation et notification du client.

    Appelée après l'enregistrement de l'annulation. `client` a été relevé
    AVANT que sa demande ne soit annulée : sur un trajet retour, c'est cette
    demande qui dit qui était le client, et elle ne le dit plus ensuite.
    Un échec ici est journalisé, jamais propagé.
    """
    try:
        from messaging.services import send_system_message
        transporter_name = f"{transporter.first_name} {transporter.last_name}".strip()
        send_system_message(
            job,
            f"Le transporteur {transporter_name} a annulé la mission.\n"
            f"Raison : {reason}\n"
            f"La mission est de nouveau ouverte aux offres.",
            actor=transporter,
            code='TRANSPORTER_CANCELLED',
            params={'name': transporter_name, 'reason': reason},
        )
    except Exception:
        logger.exception('TRANSPORTER_CANCEL_MESSAGE_FAILED: job_id=%s', job.id)

    try:
        from notifications.services import notify_transporter_cancelled
        if client is not None:
            notify_transporter_cancelled(job, transporter, reason, client=client)
    except Exception:
        logger.exception('TRANSPORTER_CANCEL_NOTIFICATION_FAILED: job_id=%s', job.id)


class TransporterCancelView(APIView):
    """
    POST /api/jobs/{id}/transporter-cancel/
    P2-03: Assigned transporter cancels an IN_PROGRESS job.
    Triggers escrow refund if DIGITAL, reverts job to PUBLISHED.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    @transaction.atomic
    def post(self, request, job_id):
        # Ligne verrouillée : l'annulation ne peut pas croiser une livraison ou
        # une autre annulation faite au même moment.
        job = get_object_or_404(TransportJob.objects.select_for_update(), id=job_id)

        # Verify transporter is the assignee
        offer = job.offers.filter(
            status=Offer.Status.ACCEPTED,
            transporter=request.user
        ).first()
        if not offer:
            return Response(
                {'error': 'Vous n\'êtes pas assigné à cette mission.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if job.status not in (TransportJob.Status.IN_PROGRESS, TransportJob.Status.MATCHED):
            return Response(
                {'error': 'Annulation possible uniquement pour les missions assignées ou en cours.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        reason = request.data.get('reason', '').strip()
        if not reason:
            return Response(
                {'error': 'Veuillez fournir une raison pour l\'annulation.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 1. Revert offer status
        offer.status = Offer.Status.WITHDRAWN
        offer.save()

        # 2. Revert job to PUBLISHED so client can receive new offers
        job.status = TransportJob.Status.PUBLISHED
        job.save()

        # 2b. Durable trace (D4' — feeds the real K7 completion rate)
        try:
            from ...models import JobEvent
            JobEvent.objects.create(
                job=job, event='CANCELLED_BY_TRANSPORTER',
                actor=request.user, metadata={'reason': reason},
            )
        except Exception:
            logger.exception('TRANSPORTER_CANCEL_EVENT_FAILED: job_id=%s', job.id)

        # 3. Refund any refundable escrow (HELD/INITIATED) — service handles lookup
        try:
            from payments.services import refund_escrow
            refund_escrow(job, reason=f"Transporter cancellation: {reason}")
        except Exception:
            # L'annulation n'est pas bloquée, mais l'échec d'un remboursement
            # doit se voir dans les journaux.
            logger.exception('TRANSPORTER_CANCEL_REFUND_FAILED: job_id=%s', job.id)

        # 3b. The Booking contract is void — remove it so a future acceptance
        # can create a fresh one (Booking.job is a OneToOneField).
        try:
            from payments.models import Booking
            Booking.objects.filter(job=job).delete()
        except Exception:
            logger.exception('TRANSPORTER_CANCEL_BOOKING_DELETE_FAILED: job_id=%s', job.id)

        # 4-5. Message de conversation et notification du client : après
        # l'enregistrement. Le client est relevé ICI, avant l'étape 6 : sur un
        # trajet retour, c'est sa demande acceptée qui dit qui il est.
        client = get_job_client(job)
        transaction.on_commit(partial(
            _annoncer_annulation_transporteur, job, request.user, client, reason,
        ))

        # 6. Trajet retour : la demande du client était « acceptée », elle ne
        # l'est plus. Sans cela le client gardait une réservation fantôme sur
        # un trajet republié, sans aucun moyen de la fermer, et restait reconnu
        # comme le client du trajet (il pouvait lire l'offre du client suivant).
        # Fait après le relevé du client ci-dessus, pour la raison dite.
        if job.is_return_trip:
            from ...models import ReturnTripRequest
            job.trip_requests.filter(
                status=ReturnTripRequest.Status.ACCEPTED,
            ).update(
                status=ReturnTripRequest.Status.CANCELLED,
                response_message=f"Annulée par le transporteur : {reason}"[:500],
            )

        return Response({
            'message': 'Mission annulée. La mission est de nouveau ouverte aux offres.',
            'job_status': 'PUBLISHED',
        })
