"""
Vues des paiements, rangées par sujet.

Les routes importent depuis `payments.views` : cette adresse ne bouge pas.
"""
from .checkout import (
    InitiatePaymentView,
)
from .gateway import (
    PaymentWebhookView,
    VerifyPaymentView,
    PaymentStatusView,
)
from .completion import (
    ConfirmCompletionView,
    JobBookingDetailView,
    JobEscrowDetailView,
)
from .admin import (
    AdminEscrowReleaseView,
    AdminCommissionSettleView,
    AdminEscrowListView,
    AdminCommissionListView,
)
from .wallet import (
    ClientWalletView,
    TransporterWalletView,
)
from .withdrawals import (
    WithdrawalRequestCreateView,
)

__all__ = [
    'InitiatePaymentView',
    'PaymentWebhookView',
    'VerifyPaymentView',
    'PaymentStatusView',
    'ConfirmCompletionView',
    'JobBookingDetailView',
    'JobEscrowDetailView',
    'AdminEscrowReleaseView',
    'AdminCommissionSettleView',
    'AdminEscrowListView',
    'AdminCommissionListView',
    'ClientWalletView',
    'TransporterWalletView',
    'WithdrawalRequestCreateView',
]
