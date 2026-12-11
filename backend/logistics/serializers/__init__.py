"""
Sérialiseurs de logistics, rangés par sujet.

Le reste du code importe depuis `logistics.serializers` : ce fichier garde
cette adresse stable, quel que soit le fichier où vit chaque classe.
"""
from .jobs_write import (
    TransportJobCreateSerializer,
    TransportJobUpdateSerializer,
    JobActionSerializer,
)
from .jobs_list import (
    TransportJobListSerializer,
)
from .jobs_detail import (
    TransportJobDetailSerializer,
)
from .offers_write import (
    OfferCreateSerializer,
    OfferAcceptSerializer,
    OfferWithdrawSerializer,
)
from .offers_read import (
    OfferListSerializer,
    OfferDetailSerializer,
)
from .transporter_profile import (
    TransporterProfileSerializer,
)
from .transporter_edit import (
    TransporterProfileEditSerializer,
    TransporterMissionSerializer,
)
from .return_trips import (
    StructuredCapacityValidationMixin,
    ReturnTripCreateSerializer,
    ReturnTripUpdateSerializer,
)
from .trip_requests import (
    ReturnTripRequestSerializer,
    ReturnTripRequestCreateSerializer,
)
from .client_profile import (
    ClientProfileUpdateSerializer,
    ClientProfileSerializer,
)

__all__ = [
    'TransportJobCreateSerializer',
    'TransportJobUpdateSerializer',
    'JobActionSerializer',
    'TransportJobListSerializer',
    'TransportJobDetailSerializer',
    'OfferCreateSerializer',
    'OfferAcceptSerializer',
    'OfferWithdrawSerializer',
    'OfferListSerializer',
    'OfferDetailSerializer',
    'TransporterProfileSerializer',
    'TransporterProfileEditSerializer',
    'TransporterMissionSerializer',
    'StructuredCapacityValidationMixin',
    'ReturnTripCreateSerializer',
    'ReturnTripUpdateSerializer',
    'ReturnTripRequestSerializer',
    'ReturnTripRequestCreateSerializer',
    'ClientProfileUpdateSerializer',
    'ClientProfileSerializer',
]
