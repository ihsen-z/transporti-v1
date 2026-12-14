"""Lancement d'un paiement en ligne."""
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.shortcuts import get_object_or_404
from ..models import EscrowTransaction, Booking
from ..gateway import get_payment_gateway
from ..online import PAIEMENT_EN_LIGNE_INDISPONIBLE, online_payment_enabled
from logistics.models import TransportJob
from logistics.participants import get_paying_client
from users.permissions import RequireRole


# =============================================================================
# PAYMENT GATEWAY ENDPOINTS
# =============================================================================

class InitiatePaymentView(APIView):
    """
    POST /api/payments/initiate/
    Client initiates payment for a booking via the configured gateway.
    Body: { "job_id": int, "platform": str } (platform defaults to 'web')
    Returns: { "payment_url": str, "gateway_ref": str, "callback_url": str (optional) }
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]

    def post(self, request):
        if not online_payment_enabled():
            return Response({'error': PAIEMENT_EN_LIGNE_INDISPONIBLE}, status=status.HTTP_400_BAD_REQUEST)

        job_id = request.data.get('job_id')
        if not job_id:
            return Response({'error': 'job_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        # The payer is not always the job owner: on a return trip the owner is
        # the TRANSPORTER and the paying client is the one whose request was
        # accepted. Filtering on owner=request.user made every return-trip
        # payment return 404 — the pivot could not be paid at all.
        job = get_object_or_404(TransportJob, id=job_id)
        payer = get_paying_client(job)
        if payer is None or payer.id != request.user.id:
            return Response(
                {'error': 'You are not the paying client for this job.'},
                status=status.HTTP_403_FORBIDDEN
            )

        # D3 (escrow strict): payment happens while the job is MATCHED;
        # the job only becomes IN_PROGRESS once the escrow is HELD.
        if job.status != TransportJob.Status.MATCHED:
            return Response(
                {'error': f'Job must be MATCHED (awaiting payment). Current: {job.status}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Get accepted offer
        try:
            from ..models import Booking
            booking = Booking.objects.get(job=job)
        except Booking.DoesNotExist:
            return Response(
                {'error': 'No booking found for this job'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Only for DIGITAL payment method
        if booking.payment_method != 'DIGITAL':
            return Response(
                {'error': 'Payment initiation only for DIGITAL payments. This booking uses COD.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Check if escrow already exists
        if EscrowTransaction.objects.filter(booking_reference=job, status='HELD').exists():
            return Response(
                {'error': 'Payment already processed for this booking.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Initiate payment via gateway
        platform = request.data.get('platform', 'web')
        gateway = get_payment_gateway()

        if platform == 'mobile':
            from django.conf import settings
            mobile_scheme = getattr(settings, 'MOBILE_APP_SCHEME', 'transporti')
            success_url = f"{mobile_scheme}://payment/callback?status=success&job_id={job.id}"
            fail_url = f"{mobile_scheme}://payment/callback?status=failed&job_id={job.id}"
        else:
            frontend_url = request.build_absolute_uri('/').rstrip('/')
            success_url = f"{frontend_url}/jobs/{job.id}?payment=success"
            fail_url = f"{frontend_url}/jobs/{job.id}?payment=failed"

        result = gateway.init_payment(
            amount=booking.final_price,
            description=f"Transporti - Job #{job.id}",
            order_id=f"TRN-{job.id}-{booking.id}",
            success_url=success_url,
            fail_url=fail_url,
        )

        if not result.success:
            return Response(
                {'error': f'Payment initiation failed: {result.error}'},
                status=status.HTTP_502_BAD_GATEWAY
            )

        # Create escrow in INITIATED state
        escrow = EscrowTransaction.objects.create(
            booking_reference=job,
            status=EscrowTransaction.Status.INITIATED,
            amount=booking.final_price,
            gateway_reference=result.gateway_ref,
        )

        response_data = {
            'payment_url': result.payment_url,
            'gateway_ref': result.gateway_ref,
            'escrow_id': escrow.id,
        }

        if platform == 'mobile':
            from django.conf import settings
            mobile_scheme = getattr(settings, 'MOBILE_APP_SCHEME', 'transporti')
            response_data['callback_url'] = f"{mobile_scheme}://payment/callback"

        return Response(response_data)
