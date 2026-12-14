"""Actions et listes réservées à l'administration."""
from rest_framework import status, generics
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.shortcuts import get_object_or_404
from ..models import EscrowTransaction, CommissionLedger
from ..serializers import (
    EscrowReleaseSerializer,
    CommissionSettleSerializer,
    EscrowDetailSerializer,
    CommissionLedgerDetailSerializer,
)
from ..services import release_escrow_on_completion, settle_commission_debt
from users.permissions import RequireRole


# =============================================================================
# ADMIN ENDPOINTS
# =============================================================================

class AdminEscrowReleaseView(generics.GenericAPIView):
    """
    POST /api/admin/escrow/{escrow_id}/release/
    Admin manually releases escrow.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN')]
    serializer_class = EscrowReleaseSerializer
    
    def post(self, request, escrow_id):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        reason = serializer.validated_data['reason']
        
        # Get escrow
        escrow = get_object_or_404(EscrowTransaction, id=escrow_id)
        job = escrow.booking_reference
        
        # Release
        try:
            escrow = release_escrow_on_completion(
                job=job,
                admin_user=request.user,
                reason=reason
            )
            
            return Response({
                'message': 'Escrow released by admin.',
                'escrow': EscrowDetailSerializer(escrow).data
            })
        except ValueError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class AdminCommissionSettleView(generics.GenericAPIView):
    """
    POST /api/admin/commission/{ledger_id}/settle/
    Admin marks commission debt as settled.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN')]
    serializer_class = CommissionSettleSerializer
    
    def post(self, request, ledger_id):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        reason = serializer.validated_data['reason']
        
        # Settle
        try:
            ledger = settle_commission_debt(
                ledger_id=ledger_id,
                admin_user=request.user,
                reason=reason
            )
            
            return Response({
                'message': 'Commission debt settled.',
                'ledger': CommissionLedgerDetailSerializer(ledger).data
            })
        except ValueError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class AdminEscrowListView(generics.ListAPIView):
    """
    GET /api/admin/escrow/
    Admin views all escrow transactions.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN')]
    serializer_class = EscrowDetailSerializer
    queryset = EscrowTransaction.objects.all().order_by('-created_at')


class AdminCommissionListView(generics.ListAPIView):
    """
    GET /api/admin/commission/
    Admin views all commission ledger entries.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN')]
    serializer_class = CommissionLedgerDetailSerializer
    queryset = CommissionLedger.objects.all().order_by('-created_at')
