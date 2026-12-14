"""Libération et remboursement manuels d'un séquestre."""
import logging
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from users.permissions import RequireRole
from payments.models import EscrowTransaction


logger = logging.getLogger('transporti')


class AdminEscrowReleaseView(APIView):
    """
    POST /api/admin/escrow/<id>/release/
    P1: Admin manually releases a HELD escrow.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN')]

    def post(self, request, pk):
        from rest_framework import status as drf_status
        escrow = EscrowTransaction.objects.filter(pk=pk).first()
        if not escrow:
            return Response({'error': 'Escrow introuvable.'}, status=drf_status.HTTP_404_NOT_FOUND)

        if escrow.status != 'HELD':
            return Response(
                {'error': f'Impossible de libérer un escrow en statut {escrow.status}. Seuls les escrows HELD peuvent être libérés.'},
                status=drf_status.HTTP_400_BAD_REQUEST
            )

        reason = request.data.get('reason', '').strip()
        if not reason:
            return Response({'error': 'La raison est obligatoire.'}, status=drf_status.HTTP_400_BAD_REQUEST)

        escrow.status = 'RELEASED'
        escrow.save(update_fields=['status', 'updated_at'])

        logger.info(
            f"ADMIN_ACTION: escrow_released | admin={request.user.email} "
            f"| escrow={escrow.id} | amount={escrow.amount} | job={escrow.booking_reference_id}"
        )

        try:
            from admin_audit.services import log_admin_action
            log_admin_action(
                request, 'ESCROW_RELEASED', 'escrow', escrow.id,
                target_label=f'Escrow #{escrow.id} libéré ({escrow.amount} TND)',
                details={'reason': reason, 'job_id': escrow.booking_reference_id},
            )
        except Exception as e:
            logger.warning(f"Audit log failed for escrow release #{escrow.id}: {e}")

        return Response({
            'message': f'Escrow #{escrow.id} libéré avec succès ({escrow.amount} TND).',
            'escrowId': escrow.id,
            'status': 'RELEASED',
        })


class AdminEscrowRefundView(APIView):
    """
    POST /api/admin/escrow/<id>/refund/
    P1: Admin manually refunds a HELD or FAILED escrow.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN')]

    def post(self, request, pk):
        from rest_framework import status as drf_status
        escrow = EscrowTransaction.objects.filter(pk=pk).first()
        if not escrow:
            return Response({'error': 'Escrow introuvable.'}, status=drf_status.HTTP_404_NOT_FOUND)

        if escrow.status not in ('HELD', 'FAILED'):
            return Response(
                {'error': f'Impossible de rembourser un escrow en statut {escrow.status}. Seuls HELD/FAILED sont remboursables.'},
                status=drf_status.HTTP_400_BAD_REQUEST
            )

        reason = request.data.get('reason', '').strip()
        if not reason:
            return Response({'error': 'La raison est obligatoire.'}, status=drf_status.HTTP_400_BAD_REQUEST)

        old_status = escrow.status
        escrow.status = 'REFUNDED'
        escrow.save(update_fields=['status', 'updated_at'])

        logger.info(
            f"ADMIN_ACTION: escrow_refunded | admin={request.user.email} "
            f"| escrow={escrow.id} | amount={escrow.amount} | job={escrow.booking_reference_id}"
        )

        try:
            from admin_audit.services import log_admin_action
            log_admin_action(
                request, 'ESCROW_REFUNDED', 'escrow', escrow.id,
                target_label=f'Escrow #{escrow.id} remboursé ({escrow.amount} TND)',
                details={'reason': reason, 'old_status': old_status, 'job_id': escrow.booking_reference_id},
            )
        except Exception as e:
            logger.warning(f"Audit log failed for escrow refund #{escrow.id}: {e}")

        return Response({
            'message': f'Escrow #{escrow.id} remboursé avec succès ({escrow.amount} TND).',
            'escrowId': escrow.id,
            'status': 'REFUNDED',
        })
