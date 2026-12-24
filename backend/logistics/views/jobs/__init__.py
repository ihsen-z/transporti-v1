"""
Vues des demandes de transport, rangées par étape de la vie d'une mission.

`logistics.views` les réexporte : les routes importent toujours de là.
"""
from .creation import (
    JobCreateView,
    JobUpdateView,
    JobPublishView,
)
from .listing import (
    JobMyListView,
    TransporterJobListView,
    JobPublicListView,
)
from .detail import (
    JobDetailView,
    JobEventsView,
)
from .position import (
    JobPositionView,
    JobPositionRequestView,
)
from .start import (
    JobConfirmStartView,
)
from .cancel_transporter import (
    TransporterCancelView,
)
from .cancel_client import (
    ClientBookingCancelView,
    JobCancelView,
)
from .complete import (
    JobCompleteView,
)

__all__ = [
    'JobCreateView',
    'JobUpdateView',
    'JobPublishView',
    'JobMyListView',
    'TransporterJobListView',
    'JobPublicListView',
    'JobDetailView',
    'JobEventsView',
    'JobPositionView',
    'JobPositionRequestView',
    'JobConfirmStartView',
    'TransporterCancelView',
    'ClientBookingCancelView',
    'JobCancelView',
    'JobCompleteView',
]
