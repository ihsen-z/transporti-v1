"""
Vues de l'administration, rangées par sujet.

Toutes exigent le rôle ADMIN. Les routes importent depuis
`transporti_core.views_admin` : cette adresse ne bouge pas.
"""
from .stats import (
    AdminStatsView,
)
from .jobs_read import (
    AdminJobListView,
    AdminJobDetailView,
)
from .jobs_actions import (
    AdminJobCancelView,
    AdminJobForceStatusView,
)
from .users import (
    AdminUserListView,
)
from .monitoring import (
    AdminActivityView,
    AdminAlertsView,
)
from .escrow import (
    AdminEscrowReleaseView,
    AdminEscrowRefundView,
)

__all__ = [
    'AdminStatsView',
    'AdminJobListView',
    'AdminJobDetailView',
    'AdminJobCancelView',
    'AdminJobForceStatusView',
    'AdminUserListView',
    'AdminActivityView',
    'AdminAlertsView',
    'AdminEscrowReleaseView',
    'AdminEscrowRefundView',
]
