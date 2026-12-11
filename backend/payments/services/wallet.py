"""Résumé du portefeuille, côté transporteur et côté client."""
from decimal import Decimal
from ..models import EscrowTransaction, CommissionLedger
from logistics.models import TransportJob, Offer


def get_wallet_summary(transporter) -> dict:
    """
    Transporter wallet figures (DICTIONNAIRE_KPI K10/K11) — single source of truth.

    - released_net: Σ price_net of the transporter's ACCEPTED offers whose job
      has a RELEASED escrow (money actually earned through the platform)
    - pending_net: same but escrow still HELD (delivered/being delivered,
      awaiting confirmation or auto-release)
    - cod_collected_net: Σ price_net of COD missions already delivered. This is
      money the transporter took in CASH, so it is reported separately and is
      deliberately NOT part of `available` — the platform owes nothing on it.
      Before this figure existed, a delivered COD mission showed 0 TND
      everywhere, which read as "I worked for nothing".
    - cod_debt: Σ unsettled CommissionLedger (commission owed on cash jobs)
    - withdrawals_total: Σ non-rejected withdrawal requests
    - available: released_net − withdrawals_total − cod_debt (compensation)
    """
    from django.db.models import Sum, F
    from ..models import WithdrawalRequest, Booking

    accepted = Offer.objects.filter(transporter=transporter, status='ACCEPTED')

    released_net = accepted.filter(
        job__escrow_transactions__status=EscrowTransaction.Status.RELEASED
    ).aggregate(total=Sum('price_net'))['total'] or Decimal('0')

    pending_net = accepted.filter(
        job__escrow_transactions__status=EscrowTransaction.Status.HELD
    ).aggregate(total=Sum('price_net'))['total'] or Decimal('0')

    # Cash already collected on delivered COD missions. Scoped through the
    # booking so a DIGITAL mission never lands here.
    cod_collected_net = accepted.filter(
        job__booking__payment_method=Booking.PaymentMethod.COD,
        job__status=TransportJob.Status.COMPLETED,
    ).aggregate(total=Sum('price_net'))['total'] or Decimal('0')

    cod_debt = CommissionLedger.objects.filter(
        transporter=transporter, is_settled=False
    ).aggregate(total=Sum('amount'))['total'] or Decimal('0')

    withdrawals_total = WithdrawalRequest.objects.filter(
        transporter=transporter
    ).exclude(status=WithdrawalRequest.Status.REJECTED).aggregate(
        total=Sum('amount')
    )['total'] or Decimal('0')

    available = released_net - withdrawals_total - cod_debt

    return {
        'released_net': released_net,
        'pending_net': pending_net,
        'cod_collected_net': cod_collected_net,
        'cod_debt': cod_debt,
        'withdrawals_total': withdrawals_total,
        'available': available,
    }


def get_client_wallet_summary(client) -> dict:
    """
    Figures d'argent d'un CLIENT — miroir de `get_wallet_summary`.

    C5.1. L'audit du plan annoncait « `wallet/` existe, absent de la navigation
    client » : c'etait faux. `TransporterWalletView` porte
    `RequireRole('TRANSPORTER')` et repond 403 a un client. Il manquait donc
    l'endpoint, pas un lien de menu.

    Un client ne possede pas de solde : il n'a rien a retirer. Ce qui le
    concerne, c'est OU EN EST SON ARGENT :

    - `held` : seques­tre sur des missions en cours. Ni depense ni recuperable
      — c'est precisement ce que l'escrow promet, et le montre.
    - `released` : verse aux transporteurs apres confirmation. C'est ce qu'il a
      REELLEMENT paye via la plateforme.
    - `refunded` : rembourse (annulation, litige tranche en sa faveur).
    - `cod_pending` : reservations en especes non encore livrees. La plateforme
      n'a jamais tenu cet argent ; l'omettre laisserait croire au client qu'il
      ne doit rien alors qu'il paiera a la livraison.

    Aucun total « depense » n'est renvoye : additionner un escrow detenu, un
    escrow verse et une dette en especes donnerait un chiffre qui ne correspond
    a aucune realite comptable.
    """
    from django.db.models import Sum
    from ..models import Booking

    escrows = EscrowTransaction.objects.filter(booking_reference__owner=client)

    def _somme(statut):
        return escrows.filter(status=statut).aggregate(
            total=Sum('amount')
        )['total'] or Decimal('0')

    cod_pending = Booking.objects.filter(
        job__owner=client,
        payment_method=Booking.PaymentMethod.COD,
    ).exclude(
        job__status__in=[
            TransportJob.Status.COMPLETED,
            TransportJob.Status.CANCELLED,
        ]
    ).aggregate(total=Sum('final_price'))['total'] or Decimal('0')

    return {
        'held': _somme(EscrowTransaction.Status.HELD),
        'released': _somme(EscrowTransaction.Status.RELEASED),
        'refunded': _somme(EscrowTransaction.Status.REFUNDED),
        'cod_pending': cod_pending,
    }
