"""Annulation par le client : réservation ou demande."""
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from django.shortcuts import get_object_or_404
from ...models import TransportJob, Offer
from ...participants import get_job_client, get_job_transporter
from users.permissions import RequireRole


class ClientBookingCancelView(APIView):
    """
    POST /api/jobs/{id}/client-cancel/
    The engaged CLIENT cancels a mission that has already been accepted.

    JobCancelView only covers a job the client owns while it is still DRAFT or
    PUBLISHED. Once accepted there was no client-side exit at all: the client
    was locked in with only the transporter able to cancel.

    Channel asymmetry, deliberate:
    * classic mission — the job belongs to the client, so cancelling it moves
      the job to CANCELLED;
    * return trip — the job is the TRANSPORTER's trip, so the client leaving
      must not destroy it: the trip goes back to PUBLISHED and can be booked
      by someone else.

    Cancellation policy (delay window, penalty) is a pending product decision;
    no penalty is applied here. Refunds go through refund_escrow, so a digital
    payment already held is released back to the client.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]

    @transaction.atomic
    def post(self, request, job_id):
        # Ligne verrouillée : voir cancel_transporter (même raison).
        job = get_object_or_404(TransportJob.objects.select_for_update(), id=job_id)

        client = get_job_client(job)
        if client is None or client.id != request.user.id:
            return Response(
                {'error': "Vous n'êtes pas le client de cette mission."},
                status=status.HTTP_403_FORBIDDEN
            )

        if job.status not in (TransportJob.Status.MATCHED, TransportJob.Status.IN_PROGRESS):
            return Response(
                {'error': 'Annulation possible uniquement pour une mission acceptée ou en cours.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        reason = request.data.get('reason', '').strip()
        if not reason:
            return Response(
                {'error': "Veuillez fournir une raison pour l'annulation."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 1. The accepted offer is void
        offer = job.offers.filter(status=Offer.Status.ACCEPTED).first()
        if offer:
            offer.status = Offer.Status.WITHDRAWN
            offer.save()

        # 2. On a return trip, release the accepted request too
        if job.is_return_trip:
            from ...models import ReturnTripRequest
            job.trip_requests.filter(
                client=request.user, status=ReturnTripRequest.Status.ACCEPTED
            ).update(
                status=ReturnTripRequest.Status.CANCELLED,
                response_message=f"Annulée par le client : {reason}",
            )
            job.status = TransportJob.Status.PUBLISHED
        else:
            job.status = TransportJob.Status.CANCELLED
        job.save()

        # 3. Durable trace (D4' — feeds the real K7 completion rate)
        try:
            from ...models import JobEvent
            JobEvent.objects.create(
                job=job, event='CANCELLED_BY_CLIENT',
                actor=request.user, metadata={'reason': reason},
            )
        except Exception:
            pass

        # 4. Refund any refundable escrow (HELD/INITIATED)
        try:
            from payments.services import refund_escrow
            refund_escrow(job, reason=f"Client cancellation: {reason}")
        except Exception:
            pass  # Never block the cancellation on the refund path

        # 5. The Booking contract is void (Booking.job is a OneToOneField, so it
        #    must go for a future acceptance to be able to create a fresh one)
        try:
            from payments.models import Booking
            Booking.objects.filter(job=job).delete()
        except Exception:
            pass

        # 6. System message + notify the transporter
        transporter = get_job_transporter(job)
        try:
            from messaging.services import send_system_message
            client_name = f"{request.user.first_name} {request.user.last_name}".strip()
            send_system_message(
                job,
                f"Le client {client_name} a annulé la mission.\n"
                f"Raison : {reason}",
                actor=request.user,
                code='CLIENT_CANCELLED',
                params={'name': client_name, 'reason': reason},
            )
        except Exception:
            pass

        try:
            from notifications.services import notify
            if transporter is not None:
                notify(
                    user=transporter,
                    notification_type='JOB_CANCELLED',
                    title='Mission annulée par le client',
                    message=f"La mission #{job.id} a été annulée. Raison : {reason}",
                    metadata={'job_id': job.id, 'i18n': 'JOB_CANCELLED_BY_CLIENT', 'note': reason},
                )
        except Exception:
            pass

        return Response({
            'message': 'Mission annulée.',
            'job_status': job.status,
        })


class JobCancelView(APIView):
    """
    POST /api/jobs/{id}/cancel/
    Client cancels a job (DRAFT or PUBLISHED).
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]

    def post(self, request, job_id):
        job = get_object_or_404(TransportJob, id=job_id, owner=request.user)

        if job.status not in [TransportJob.Status.DRAFT, TransportJob.Status.PUBLISHED]:
            return Response(
                {'error': 'Cette mission ne peut plus être annulée dans son statut actuel.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        job.status = TransportJob.Status.CANCELLED
        job.save()

        # Durable trace (D4')
        try:
            from ...models import JobEvent
            JobEvent.objects.create(
                job=job, event='CANCELLED_BY_CLIENT', actor=request.user)
        except Exception:
            pass

        # Withdraw all offers
        job.offers.update(status=Offer.Status.EXPIRED)

        # Auto-lock conversation if one exists (#7)
        try:
            from messaging.models import Conversation
            conv = Conversation.objects.filter(job=job).first()
            if conv:
                conv.lock()
        except Exception:
            pass

        # DB notification (P0 Fix)
        try:
            from notifications.services import notify_job_cancelled
            notify_job_cancelled(job)
        except Exception:
            pass

        return Response({'message': 'Job cancelled successfully.'})
