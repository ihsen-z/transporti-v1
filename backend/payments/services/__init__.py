"""
Services de paiement, rangés par sujet.

Règles tenues par ce paquet :
- ces fonctions sont appelées par le système, jamais directement par un utilisateur ;
- toute opération financière est atomique ;
- toute action d'administration laisse une trace d'audit ;
- aucun montant négatif ;
- un séquestre libéré ne change plus ;
- les taux de commission viennent de settings.COMMISSION_RATES, source unique.

Le reste du code importe depuis `payments.services` : cette adresse ne bouge pas.
"""
from .commission import (
    get_commission_rate,
    calculate_commission,
    TWO_PLACES,
    calculate_from_net,
    derive_net_from_total,
)
from .refunds import (
    refund_escrow,
)
from .escrow_split import (
    split_escrow,
)
from .escrow_booking import (
    activate_job_on_payment,
    create_escrow_on_booking,
)
from .escrow_release import (
    release_escrow_on_completion,
    get_escrow_eligible_for_auto_release,
)
from .wallet import (
    get_wallet_summary,
    get_client_wallet_summary,
)
from .cod_debt import (
    create_commission_debt_on_cod,
    settle_commission_debt,
)

__all__ = [
    'get_commission_rate',
    'calculate_commission',
    'TWO_PLACES',
    'calculate_from_net',
    'derive_net_from_total',
    'refund_escrow',
    'split_escrow',
    'activate_job_on_payment',
    'create_escrow_on_booking',
    'release_escrow_on_completion',
    'get_escrow_eligible_for_auto_release',
    'get_wallet_summary',
    'get_client_wallet_summary',
    'create_commission_debt_on_cod',
    'settle_commission_debt',
]
