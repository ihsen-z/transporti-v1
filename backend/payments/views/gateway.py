"""Retour de la passerelle : notification, vérification, état."""
import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.shortcuts import get_object_or_404
from ..models import EscrowTransaction
from ..gateway import get_payment_gateway
from ..online import online_payment_enabled
from logistics.models import TransportJob
from logistics.participants import get_paying_client, is_job_participant


logger = logging.getLogger('payments')


class PaymentWebhookView(APIView):
    """
    POST /api/payments/webhook/
    Callback from payment gateway when payment status changes.
    No authentication (called by gateway server).
    HMAC-SHA256 signature validation (Sprint 2 R4).
    """
    permission_classes = []  # Public endpoint

    def post(self, request):
        # Mode « espèces seules » : aucun paiement en ligne n'existe, et le
        # secret de signature n'est alors pas exigé (settings.py). Tout appel
        # est refusé avant même de lire la référence.
        if not online_payment_enabled():
            return Response({'error': 'Online payment is disabled.'}, status=status.HTTP_404_NOT_FOUND)

        # R4: Verify webhook signature before processing
        from ..webhook_security import verify_webhook_signature
        verify_webhook_signature(request)

        gateway_ref = request.data.get('payment_ref') or request.data.get('paymentRef', '')
        payment_status = request.data.get('status', 'pending')

        if not gateway_ref:
            return Response({'error': 'Missing payment_ref'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            escrow = EscrowTransaction.objects.get(gateway_reference=gateway_ref)
        except EscrowTransaction.DoesNotExist:
            return Response({'error': 'Unknown payment reference'}, status=status.HTTP_404_NOT_FOUND)

        if payment_status == 'completed' and escrow.status == EscrowTransaction.Status.INITIATED:
            escrow.status = EscrowTransaction.Status.HELD
            escrow.save()
            # D3: secured payment starts the mission (MATCHED → IN_PROGRESS)
            from ..services import activate_job_on_payment
            try:
                activate_job_on_payment(escrow)
            except Exception:
                logger.exception('PAYMENT_ACTIVATION_FAILED: escrow_id=%s', escrow.id)
            return Response({'status': 'escrow_held'})
        elif payment_status == 'failed' and escrow.status == EscrowTransaction.Status.INITIATED:
            escrow.status = EscrowTransaction.Status.FAILED
            escrow.save()
            return Response({'status': 'payment_failed'})

        return Response({'status': 'no_change'})


class VerifyPaymentView(APIView):
    """
    POST /api/payments/verify/
    Body: { "gateway_ref": str }

    Client-side payment confirmation: called when the payer returns from the
    gateway redirect. Queries the gateway's authoritative status and applies
    it (INITIATED → HELD/FAILED). Idempotent — safe to call repeatedly.
    In SANDBOX mode the gateway always reports 'completed', which closes the
    loop locally where no webhook can reach us.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        gateway_ref = request.data.get('gateway_ref', '')
        if not gateway_ref:
            return Response({'error': 'gateway_ref is required'}, status=status.HTTP_400_BAD_REQUEST)

        escrow = get_object_or_404(EscrowTransaction, gateway_reference=gateway_ref)
        job = escrow.booking_reference
        # Same reasoning as InitiatePaymentView: the payer is the job's client,
        # which on a return trip is not the owner.
        payer = get_paying_client(job)
        if payer is None or payer.id != request.user.id:
            return Response(
                {'error': 'You do not have permission to verify this payment.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if escrow.status == EscrowTransaction.Status.INITIATED:
            gateway = get_payment_gateway()
            result = gateway.check_status(gateway_ref)
            if result.status == 'completed':
                escrow.status = EscrowTransaction.Status.HELD
                escrow.save()
                from ..services import activate_job_on_payment
                try:
                    activate_job_on_payment(escrow)
                except Exception:
                    logger.exception('PAYMENT_ACTIVATION_FAILED: escrow_id=%s', escrow.id)
            elif result.status == 'failed':
                escrow.status = EscrowTransaction.Status.FAILED
                escrow.save()

        return Response({
            'status': escrow.status,
            'job_id': job.id,
            'job_status': TransportJob.objects.get(id=job.id).status,
        })


class PaymentStatusView(APIView):
    """
    GET /api/payments/<reference>/status/
    Retrieve payment status by gateway reference.
    Accessible only to the job owner (client) or the accepted transporter.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, reference):
        escrow = get_object_or_404(EscrowTransaction, gateway_reference=reference)
        
        # Verify the user is one of the two parties — resolved through the
        # shared rule, so the client of a return trip is recognised.
        job = escrow.booking_reference
        if not is_job_participant(request.user, job):
            return Response(
                {'error': 'You do not have permission to view this payment status.'},
                status=status.HTTP_403_FORBIDDEN
            )

        return Response({
            'gateway_reference': escrow.gateway_reference,
            'status': escrow.status,
            'amount': escrow.amount,
            'job_id': job.id,
            'updated_at': escrow.updated_at,
        })
