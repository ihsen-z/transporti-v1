"""Détail complet d'une demande de transport."""
from django.core.exceptions import ObjectDoesNotExist
from rest_framework import serializers
from django.utils import timezone
from ..models import TransportJob
from ..participants import get_job_client, get_paying_client, is_job_participant
from ..position_sharing import position_state
from ..address_privacy import ExactAddressesAfterAgreementMixin


class TransportJobDetailSerializer(ExactAddressesAfterAgreementMixin,
                                  serializers.ModelSerializer):
    """
    Detailed view for job owner.
    """
    owner = serializers.SerializerMethodField()
    accepted_transporter = serializers.SerializerMethodField()
    client_contact = serializers.SerializerMethodField()
    has_reviewed = serializers.SerializerMethodField()
    client_confirmed = serializers.SerializerMethodField()
    commission_rate = serializers.SerializerMethodField()
    my_offer = serializers.SerializerMethodField()
    booking_payment_method = serializers.SerializerMethodField()
    is_expired = serializers.SerializerMethodField()
    my_trip_request = serializers.SerializerMethodField()
    pending_requests_count = serializers.SerializerMethodField()
    events = serializers.SerializerMethodField()
    delivery_pin = serializers.SerializerMethodField()
    position = serializers.SerializerMethodField()

    class Meta:
        model = TransportJob
        fields = [
            'id', 'job_type', 'status',
            'pickup_address', 'pickup_governorate', 'pickup_lat', 'pickup_lng',
            'dropoff_address', 'dropoff_governorate', 'dropoff_lat', 'dropoff_lng',
            'scheduled_time', 'specifications', 'description', 'photos',
            'price_tnd_min', 'price_tnd_max', 'owner',
            'pickup_hint', 'dropoff_hint',
            'is_return_trip', 'available_capacity', 'instant_booking',
            'available_capacity_kg', 'available_capacity_m3',
            'distance_km', 'is_expired',
            'accepted_transporter', 'client_contact', 'has_reviewed', 'client_confirmed',
            'commission_rate', 'my_offer', 'booking_payment_method',
            'my_trip_request', 'pending_requests_count',
            'events', 'delivery_pin', 'position',
            'view_count',
            'created_at', 'updated_at'
        ]
        read_only_fields = fields

    def get_events(self, obj) -> list:
        """Sprint 6 (D2') — mission timeline, visible to both parties."""
        return [
            {
                'event': e.event,
                'created_at': e.created_at.isoformat(),
                'pod_photo_url': (e.metadata or {}).get('pod_photo_url', ''),
            }
            for e in obj.events.all()
        ]

    def get_position(self, obj) -> dict | None:
        """Position approximative du transporteur, pour les deux parties.

        Servie seulement pendant la mission : une fois livrée ou annulée, il
        n'y a plus de raison de dire où se trouve le transporteur.
        """
        request = self.context.get('request')
        if not request or obj.status != TransportJob.Status.IN_PROGRESS:
            return None
        if not is_job_participant(request.user, obj):
            return None
        return position_state(obj)

    def get_delivery_pin(self, obj) -> str | None:
        """D7 — the POD code is revealed to the PAYING CLIENT only.

        Classic mission: the payer is the job owner. Return trip: the owner is
        the transporter — the payer is the client of the ACCEPTED request.
        """
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        payer = get_paying_client(obj)
        if payer is None or payer.id != request.user.id:
            return None
        try:
            return obj.booking.delivery_pin
        except ObjectDoesNotExist:
            return None

    def get_is_expired(self, obj) -> bool:
        """PUBLISHED job whose pickup date is past (return-trip lifecycle)."""
        from django.utils import timezone
        return bool(
            obj.status == TransportJob.Status.PUBLISHED
            and obj.scheduled_time and obj.scheduled_time < timezone.now()
        )

    def get_my_trip_request(self, obj) -> dict | None:
        """D5 — the current client's latest request on this return trip."""
        request = self.context.get('request')
        if not obj.is_return_trip or not request or not request.user.is_authenticated:
            return None
        if request.user.id == obj.owner_id:
            return None
        req = obj.trip_requests.filter(client=request.user).order_by('-created_at').first()
        if not req:
            return None
        return {
            'id': req.id,
            'status': req.status,
            'proposed_price': float(req.proposed_price),
            'counter_price': float(req.counter_price) if req.counter_price is not None else None,
            'payment_method': req.payment_method,
            'response_message': req.response_message,
            'created_at': req.created_at.isoformat(),
        }

    def get_pending_requests_count(self, obj) -> int:
        """D5 — for the owner's return-trip screen."""
        request = self.context.get('request')
        if not obj.is_return_trip or not request or request.user.id != obj.owner_id:
            return 0
        return obj.trip_requests.filter(status__in=['PENDING']).count()

    def get_booking_payment_method(self, obj) -> str | None:
        """DIGITAL/COD once a Booking exists (D3), null before acceptance."""
        try:
            return obj.booking.payment_method
        except ObjectDoesNotExist:
            return None

    def get_commission_rate(self, obj) -> float:
        from payments.services import get_commission_rate
        return float(get_commission_rate(obj.job_type, obj.is_return_trip))

    def get_my_offer(self, obj) -> dict | None:
        """Current transporter's offer on this job (any status), null otherwise.

        Lets the frontend replace the offer form with an "your offer" card —
        the backend rejects re-submission whatever the existing offer's status.
        """
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        user = request.user
        if getattr(user, 'role', None) != 'TRANSPORTER' or obj.owner_id == user.id:
            return None
        offer = obj.offers.filter(transporter=user).order_by('-created_at').first()
        if not offer:
            return None
        return {
            'id': offer.id,
            'status': offer.status,
            'price_net': float(offer.price_net),
            'commission_amount': float(offer.commission_amount),
            'total_price': float(offer.total_price),
            'message': offer.message,
            'valid_until': offer.valid_until.isoformat() if offer.valid_until else None,
            'created_at': offer.created_at.isoformat(),
        }

    def get_owner(self, obj) -> dict:
        return {
            'id': obj.owner.id,
            'name': f"{obj.owner.first_name} {obj.owner.last_name}",
            'phone': obj.owner.phone if self.context.get('show_contact') else None
        }

    def get_accepted_transporter(self, obj) -> dict | None:
        """Transporteur retenu ; son téléphone va au client engagé, dès l'accord."""
        offer = obj.accepted_offer
        if not offer:
            return None
        t = offer.transporter
        return {
            'id': t.id,
            # C2.1 — l'ecran de paiement exige l'identifiant de l'OFFRE en
            # parametre. Sans lui, un client venant d'accepter une
            # contre-proposition arrivait sur « introuvable » : l'offre venait
            # pourtant d'etre creee par son acceptation.
            'offer_id': offer.id,
            'name': f"{t.first_name} {t.last_name}",
            'phone': t.phone if self._echange_les_contacts(obj) else None,
            'total_price': float(offer.total_price),
        }

    def _echange_les_contacts(self, obj) -> bool:
        """Dès l'accord, et seulement entre les deux personnes engagées."""
        request = self.context.get('request')
        return bool(
            obj.status in ('MATCHED', 'IN_PROGRESS', 'COMPLETED')
            and request and is_job_participant(request.user, obj)
        )

    def get_client_contact(self, obj) -> dict | None:
        """Le client, pour le transporteur engagé : il doit pouvoir l'appeler.

        Sur un trajet retour, `owner` est le transporteur lui-même : il ne
        voyait donc que son propre numéro.
        """
        if not self._echange_les_contacts(obj):
            return None
        client = get_job_client(obj)
        if client is None or client.id == self.context['request'].user.id:
            return None
        return {
            'id': client.id,
            'name': f'{client.first_name} {client.last_name}'.strip(),
            'phone': client.phone,
        }

    def get_has_reviewed(self, obj) -> bool:
        """Check if current user has already reviewed this job."""
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        from reviews.models import Review
        return Review.objects.filter(
            job=obj, reviewer=request.user
        ).exists()

    def get_client_confirmed(self, obj) -> bool:
        """Check if the client has confirmed delivery (escrow released)."""
        from payments.models import EscrowTransaction
        return EscrowTransaction.objects.filter(
            booking_reference=obj, status='RELEASED'
        ).exists()
