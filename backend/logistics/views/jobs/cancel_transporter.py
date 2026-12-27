"""Annulation d'une mission par le transporteur."""
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from django.shortcuts import get_object_or_404
from ...models import TransportJob, Offer
from users.permissions import RequireRole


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
            pass

        # 3. Refund any refundable escrow (HELD/INITIATED) — service handles lookup
        try:
            from payments.services import refund_escrow
            refund_escrow(job, reason=f"Transporter cancellation: {reason}")
        except Exception:
            pass  # Log but don't block

        # 3b. The Booking contract is void — remove it so a future acceptance
        # can create a fresh one (Booking.job is a OneToOneField).
        try:
            from payments.models import Booking
            Booking.objects.filter(job=job).delete()
        except Exception:
            pass

        # 4. System message in conversation
        try:
            from messaging.services import send_system_message
            transporter_name = f"{request.user.first_name} {request.user.last_name}".strip()
            send_system_message(
                job,
                f"Le transporteur {transporter_name} a annulé la mission.\n"
                f"Raison : {reason}\n"
                f"La mission est de nouveau ouverte aux offres.",
                actor=request.user,
                code='TRANSPORTER_CANCELLED',
                params={'name': transporter_name, 'reason': reason},
            )
        except Exception:
            pass

        # 5. Notify client
        try:
            from notifications.services import notify_transporter_cancelled
            notify_transporter_cancelled(job, request.user, reason)
        except Exception:
            pass

        # 6. Trajet retour : la demande du client était « acceptée », elle ne
        # l'est plus. Sans cela le client gardait une réservation fantôme sur
        # un trajet republié, sans aucun moyen de la fermer, et restait reconnu
        # comme le client du trajet (il pouvait lire l'offre du client suivant).
        # Fait en dernier : les messages ci-dessus ont besoin de savoir qui
        # était le client, et c'est cette demande qui le dit.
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
