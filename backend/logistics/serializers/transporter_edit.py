"""Modification du profil transporteur et liste de ses missions."""
from rest_framework import serializers
from ..models import TransportJob


class TransporterProfileEditSerializer(serializers.Serializer):
    """
    Serializer for transporters editing their own profile.
    Handles both User fields and TrustProfile fields.
    Email is NOT included — email changes require a separate verified flow (SEC-T1).
    """
    # User fields (email excluded — SEC-T1)
    first_name = serializers.CharField(min_length=2, max_length=150, required=False)
    last_name = serializers.CharField(min_length=2, max_length=150, required=False)
    phone = serializers.RegexField(
        regex=r'^\+?216?\d{8}$',
        max_length=20,
        required=False,
        allow_blank=True,
        error_messages={'invalid': 'Format téléphone invalide. Exemple: +21612345678'}
    )
    bio = serializers.CharField(max_length=500, required=False, allow_blank=True)

    # TrustProfile fields
    vehicle_type = serializers.CharField(max_length=50, required=False, allow_blank=True)
    vehicle_capacity_kg = serializers.DecimalField(
        max_digits=8, decimal_places=1, required=False, allow_null=True
    )
    vehicle_capacity_m3 = serializers.DecimalField(
        max_digits=7, decimal_places=2, required=False, allow_null=True
    )
    service_areas = serializers.ListField(
        child=serializers.CharField(max_length=50),
        required=False,
        allow_empty=True
    )
    specializations = serializers.ListField(
        child=serializers.CharField(max_length=50),
        required=False,
        allow_empty=True
    )
    vehicle_photos = serializers.ListField(
        child=serializers.URLField(),
        required=False,
        allow_empty=True
    )

    VALID_GOVERNORATES = [
        'Tunis', 'Ariana', 'Ben Arous', 'Manouba', 'Nabeul', 'Zaghouan',
        'Bizerte', 'Béja', 'Jendouba', 'Le Kef', 'Siliana', 'Sousse',
        'Monastir', 'Mahdia', 'Sfax', 'Kairouan', 'Kasserine', 'Sidi Bouzid',
        'Gabès', 'Médenine', 'Tataouine', 'Gafsa', 'Tozeur', 'Kébili',
    ]

    def validate_service_areas(self, value):
        invalid = [v for v in value if v not in self.VALID_GOVERNORATES]
        if invalid:
            raise serializers.ValidationError(
                f"Gouvernorats invalides: {', '.join(invalid)}"
            )
        return value

    def validate_vehicle_capacity_kg(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("La capacité doit être positive.")
        return value

    def validate_vehicle_capacity_m3(self, value):
        # Meme regle que le poids : une capacite nulle ou negative n'a pas de
        # sens, et laisser passer un 0 ferait croire a un vehicule plein.
        if value is not None and value <= 0:
            raise serializers.ValidationError("Le volume doit être positif.")
        return value


# =============================================================================
# TRANSPORTER MISSION SERIALIZERS
# =============================================================================

class TransporterMissionSerializer(serializers.ModelSerializer):
    """
    Serializer for a transporter's assigned missions.
    Shows the job + the transporter's accepted offer details.
    """
    client_name = serializers.SerializerMethodField()
    offer_price = serializers.SerializerMethodField()
    offer_price_net = serializers.SerializerMethodField()
    offer_commission = serializers.SerializerMethodField()

    class Meta:
        model = TransportJob
        fields = [
            'id', 'job_type', 'status',
            'pickup_address', 'pickup_governorate',
            'dropoff_address', 'dropoff_governorate',
            'scheduled_time', 'description',
            'client_name', 'offer_price', 'offer_price_net', 'offer_commission',
            'is_return_trip', 'available_capacity',
            'available_capacity_kg', 'available_capacity_m3',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def get_client_name(self, obj) -> str:
        owner = obj.owner
        name = f"{owner.first_name} {owner.last_name}".strip()
        return name or owner.email.split('@')[0]

    def _get_accepted_offer(self, obj):
        """Get the accepted offer cached on the instance."""
        if not hasattr(obj, '_cached_accepted_offer'):
            request = self.context.get('request')
            if request:
                obj._cached_accepted_offer = obj.offers.filter(
                    transporter=request.user, status='ACCEPTED'
                ).first()
            else:
                obj._cached_accepted_offer = obj.accepted_offer
        return obj._cached_accepted_offer

    def get_offer_price(self, obj) -> float:
        offer = self._get_accepted_offer(obj)
        return float(offer.total_price) if offer else 0

    def get_offer_price_net(self, obj) -> float:
        offer = self._get_accepted_offer(obj)
        return float(offer.price_net) if offer else 0

    def get_offer_commission(self, obj) -> float:
        offer = self._get_accepted_offer(obj)
        return float(offer.commission_amount) if offer else 0
