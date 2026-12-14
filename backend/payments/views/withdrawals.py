"""Demande de retrait."""
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from users.permissions import RequireRole


class WithdrawalRequestCreateView(APIView):
    """
    POST /api/wallet/withdrawals/
    Body: { "amount": decimal, "bank_details": str }
    Creates a manual payout request (processed back-office — D4).
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    MIN_WITHDRAWAL_TND = 10

    def post(self, request):
        from decimal import Decimal, InvalidOperation
        from ..services import get_wallet_summary
        from ..models import WithdrawalRequest

        try:
            amount = Decimal(str(request.data.get('amount', '')))
        except (InvalidOperation, TypeError):
            return Response({'amount': ['Montant invalide.']}, status=status.HTTP_400_BAD_REQUEST)

        bank_details = str(request.data.get('bank_details', '')).strip()

        if amount < self.MIN_WITHDRAWAL_TND:
            return Response(
                {'amount': [f'Le montant minimum de retrait est de {self.MIN_WITHDRAWAL_TND} TND.']},
                status=status.HTTP_400_BAD_REQUEST
            )
        if not bank_details:
            return Response(
                {'bank_details': ['Veuillez indiquer votre RIB ou destination de virement.']},
                status=status.HTTP_400_BAD_REQUEST
            )

        available = get_wallet_summary(request.user)['available']
        if amount > available:
            return Response(
                {'amount': [f'Montant supérieur à votre solde disponible ({available} TND).']},
                status=status.HTTP_400_BAD_REQUEST
            )

        withdrawal = WithdrawalRequest.objects.create(
            transporter=request.user,
            amount=amount,
            bank_details=bank_details,
        )

        return Response({
            'message': 'Demande de retrait enregistrée. Elle sera traitée sous 3 à 5 jours ouvrés.',
            'withdrawal': {
                'id': withdrawal.id,
                'amount': float(withdrawal.amount),
                'status': withdrawal.status,
                'requested_at': withdrawal.requested_at.isoformat(),
            }
        }, status=status.HTTP_201_CREATED)
