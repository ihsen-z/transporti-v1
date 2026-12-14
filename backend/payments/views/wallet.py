"""Portefeuille du client et du transporteur."""
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from ..models import EscrowTransaction, CommissionLedger, Booking
from logistics.models import TransportJob, Offer
from users.permissions import RequireRole


# =============================================================================
# TRANSPORTER WALLET (Sprint 2 — WS-A A2, decision D4)
# =============================================================================

class ClientWalletView(APIView):
    """
    GET /api/client/wallet/
    C5.1 — ou en est l'argent d'un CLIENT : seques­tre, verse, rembourse, et
    ce qu'il devra en especes.

    Endpoint NOUVEAU. `TransporterWalletView` porte
    `RequireRole('TRANSPORTER')` et repond 403 a un client : l'audit qui le
    presentait comme reutilisable cote client se trompait.

    Formules : `payments.services.get_client_wallet_summary`, source unique.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]

    def get(self, request):
        from ..services import get_client_wallet_summary

        resume = get_client_wallet_summary(request.user)

        # Historique : les mouvements d'escrow sur SES transports, du plus
        # recent au plus ancien. Le montant vient de l'escrow lui-meme, jamais
        # d'un recalcul a partir de l'offre.
        historique = []
        escrows = EscrowTransaction.objects.filter(
            booking_reference__owner=request.user
        ).select_related('booking_reference').order_by('-updated_at')[:50]
        for e in escrows:
            job = e.booking_reference
            historique.append({
                'id': e.id,
                'job_id': job.id,
                'status': e.status,
                'amount': e.amount,
                'pickup_governorate': job.pickup_governorate,
                'dropoff_governorate': job.dropoff_governorate,
                # Nature du job : le front construit l'URL canonique
                # (/demandes/<id> ou /trajets/<id>) directement depuis
                # cette ligne, sans recharger le job.
                'is_return_trip': job.is_return_trip,
                'date': e.updated_at,
            })

        return Response({**resume, 'history': historique})


class TransporterWalletView(APIView):
    """
    GET /api/wallet/
    Transporter wallet: available balance, pending escrow, COD debt,
    transaction history and withdrawal requests.
    Formulas: DICTIONNAIRE_KPI K10/K11 via payments.services.get_wallet_summary.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    def get(self, request):
        from ..services import get_wallet_summary
        from ..debt import commission_debt_limit
        from ..models import WithdrawalRequest

        summary = get_wallet_summary(request.user)

        # History: escrow movements on the transporter's accepted jobs
        accepted = Offer.objects.filter(
            transporter=request.user, status='ACCEPTED'
        ).select_related('job')
        offer_by_job = {o.job_id: o for o in accepted}

        history = []
        escrows = EscrowTransaction.objects.filter(
            booking_reference_id__in=offer_by_job.keys()
        ).order_by('-updated_at')
        for e in escrows:
            offer = offer_by_job.get(e.booking_reference_id)
            if not offer:
                continue
            history.append({
                'kind': 'ESCROW',
                'status': e.status,
                'job_id': e.booking_reference_id,
                'is_return_trip': offer.job.is_return_trip,
                'gross': float(e.amount),
                'net': float(offer.price_net),
                'date': e.updated_at.isoformat(),
            })

        withdrawals = WithdrawalRequest.objects.filter(transporter=request.user)
        for w in withdrawals:
            history.append({
                'kind': 'WITHDRAWAL',
                'status': w.status,
                'id': w.id,
                'amount': float(w.amount),
                'bank_details': w.bank_details,
                'date': (w.processed_at or w.requested_at).isoformat(),
            })

        # COD missions never create an escrow, so they were absent from the
        # history altogether: the transporter saw no trace of a cash delivery.
        cod_bookings = Booking.objects.filter(
            job_id__in=offer_by_job.keys(),
            payment_method=Booking.PaymentMethod.COD,
            job__status=TransportJob.Status.COMPLETED,
        ).select_related('job')
        for b in cod_bookings:
            offer = offer_by_job.get(b.job_id)
            if not offer:
                continue
            history.append({
                'kind': 'COD',
                'status': 'COLLECTED',
                'job_id': b.job_id,
                'is_return_trip': b.job.is_return_trip,
                'gross': float(b.final_price),
                'net': float(offer.price_net),
                'date': b.job.updated_at.isoformat(),
            })

        history.sort(key=lambda h: h['date'], reverse=True)

        cod_unsettled = CommissionLedger.objects.filter(
            transporter=request.user, is_settled=False
        ).select_related('job_reference')

        return Response({
            'available': float(summary['available']),
            'pending_net': float(summary['pending_net']),
            'released_net': float(summary['released_net']),
            # Cash taken in hand on delivered COD missions — reported apart from
            # `available`, which only covers what the platform owes.
            'cod_collected_net': float(summary['cod_collected_net']),
            'cod_debt': float(summary['cod_debt']),
            # Plafond de dette (payments/debt.py) : l'app peut prévenir le
            # transporteur AVANT qu'un refus de publication ne le surprenne.
            'commission_debt_limit': float(commission_debt_limit()),
            'blocked_for_debt': summary['cod_debt'] > commission_debt_limit(),
            'withdrawals_total': float(summary['withdrawals_total']),
            'cod_debts': [
                {
                    'job_id': c.job_reference_id,
                    'is_return_trip': c.job_reference.is_return_trip,
                    'amount': float(c.amount),
                }
                for c in cod_unsettled
            ],
            'history': history[:50],
        })
