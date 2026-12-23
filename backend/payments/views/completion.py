"""Confirmation de livraison et lecture de la réservation et du séquestre."""
from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.shortcuts import get_object_or_404
from ..models import EscrowTransaction, Booking
from ..serializers import (
    ConfirmCompletionSerializer,
    EscrowDetailSerializer,
    BookingDetailSerializer,
)
from ..services import release_escrow_on_completion
from logistics.models import TransportJob
from logistics.participants import get_paying_client, is_job_participant
from users.permissions import RequireRole


# =============================================================================
# CLIENT ENDPOINTS
# =============================================================================

class ConfirmCompletionView(generics.GenericAPIView):
    """
    POST /api/payments/confirm-completion/
    Client confirms job completion to trigger escrow release.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]
    serializer_class = ConfirmCompletionSerializer
    
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        job_id = serializer.validated_data['job_id']
        
        # Get job and verify the caller is the paying client (owner on the
        # classic channel, accepted requester on a return trip).
        job = get_object_or_404(TransportJob, id=job_id)
        payer = get_paying_client(job)
        if payer is None or payer.id != request.user.id:
            return Response(
                {'error': 'You are not the paying client for this job.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Validate job status
        if job.status != TransportJob.Status.COMPLETED:
            return Response(
                {'error': f'Job must be COMPLETED. Current status: {job.status}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Release escrow
        try:
            escrow = release_escrow_on_completion(
                job=job,
                reason=f"Client {request.user.id} confirmed completion"
            )
            
            return Response({
                'message': 'Escrow released successfully.',
                'escrow': EscrowDetailSerializer(escrow).data
            })
        except ValueError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


# =============================================================================
# JOB-SCOPED BOOKING & ESCROW ENDPOINTS (F2)
# =============================================================================

class JobBookingDetailView(APIView):
    """
    GET /api/jobs/{job_id}/booking/
    Returns the booking for a specific job.
    Accessible only to the job owner (client) or the accepted transporter.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, job_id):
        job = get_object_or_404(TransportJob, id=job_id)

        # Authorization: both sides of the transaction, resolved through the
        # shared rule so a return trip (owner == transporter, client from the
        # accepted request) is handled instead of denying the client.
        if not is_job_participant(request.user, job):
            return Response(
                {'error': 'Access denied.'},
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            booking = Booking.objects.select_related('accepted_offer').get(job=job)
        except Booking.DoesNotExist:
            return Response(
                {'error': 'No booking found for this job.'},
                status=status.HTTP_404_NOT_FOUND
            )

        return Response(BookingDetailSerializer(booking).data)


class JobEscrowDetailView(APIView):
    """
    GET /api/jobs/{job_id}/escrow/
    Returns escrow transactions for a specific job.
    Accessible only to the job owner (client) or the accepted transporter.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, job_id):
        job = get_object_or_404(TransportJob, id=job_id)

        # Authorization: both sides of the transaction, resolved through the
        # shared rule so a return trip (owner == transporter, client from the
        # accepted request) is handled instead of denying the client.
        if not is_job_participant(request.user, job):
            return Response(
                {'error': 'Access denied.'},
                status=status.HTTP_403_FORBIDDEN
            )

        escrows = EscrowTransaction.objects.filter(
            booking_reference=job
        ).order_by('-created_at')

        return Response(EscrowDetailSerializer(escrows, many=True).data)
