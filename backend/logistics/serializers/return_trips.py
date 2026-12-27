"""Publication et modification d'un trajet retour."""
from rest_framework import serializers
from django.utils import timezone
from ..models import TransportJob
from .jobs_write import TransportJobCreateSerializer


class StructuredCapacityValidationMixin:
    """
    B-2 (lot 1) — valide la capacite structuree des trajets retour.

    Partage entre creation et edition : une capacite negative ou nulle n'a pas
    de sens, et laisser passer un 0 afficherait « 0 kg disponible » sur un
    trajet publie, ce qui le rendrait invisible au matching sans que le
    transporteur comprenne pourquoi.

    Le champ texte `available_capacity` reste libre et non valide : il porte des
    descriptions comme « 2 tonnes, camion bâché » que l'on ne veut pas
    contraindre.
    """

    def validate_available_capacity_kg(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError(
                "La capacité restante doit être positive."
            )
        return value

    def validate_available_capacity_m3(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError(
                "Le volume restant doit être positif."
            )
        return value


class ReturnTripCreateSerializer(StructuredCapacityValidationMixin,
                                 serializers.ModelSerializer):
    """
    Serializer for transporters creating return trip availability.
    Similar to TransportJobCreateSerializer but with is_return_trip flag.
    """
    class Meta:
        model = TransportJob
        fields = [
            'job_type', 'pickup_address', 'pickup_governorate', 'pickup_lat', 'pickup_lng',
            'dropoff_address', 'dropoff_governorate', 'dropoff_lat', 'dropoff_lng',
            'scheduled_time', 'specifications', 'description',
            'price_tnd_min', 'price_tnd_max',
            'available_capacity', 'instant_booking',
            'available_capacity_kg', 'available_capacity_m3',
        ]

    def validate_scheduled_time(self, value):
        if value < timezone.now():
            raise serializers.ValidationError("La date doit être dans le futur.")
        return value

    def create(self, validated_data):
        validated_data['owner'] = self.context['request'].user
        validated_data['status'] = TransportJob.Status.PUBLISHED
        validated_data['is_return_trip'] = True
        from ..routing import annotate_distance_and_route
        annotate_distance_and_route(validated_data)
        return super().create(validated_data)


class ReturnTripUpdateSerializer(StructuredCapacityValidationMixin,
                                 serializers.ModelSerializer):
    """
    C9 (audit) / WS-F F2 — owner edits their PUBLISHED return trip.
    """
    class Meta:
        model = TransportJob
        fields = [
            'pickup_address', 'pickup_governorate',
            'dropoff_address', 'dropoff_governorate',
            'scheduled_time', 'description',
            'price_tnd_min', 'price_tnd_max',
            'available_capacity', 'instant_booking',
            'available_capacity_kg', 'available_capacity_m3',
        ]
        extra_kwargs = {f: {'required': False} for f in fields}

    def validate_scheduled_time(self, value):
        if value < timezone.now():
            raise serializers.ValidationError("La date doit être dans le futur.")
        return value

    def update(self, instance, validated_data):
        """Un nouveau parcours rend faux l'ancien tracé, l'ancienne distance et
        les coordonnées précises de l'extrémité déplacée : on les recalcule."""
        deplacees = [
            cote for cote in ('pickup', 'dropoff')
            if validated_data.get(f'{cote}_governorate', getattr(instance, f'{cote}_governorate'))
            != getattr(instance, f'{cote}_governorate')
        ]
        if deplacees:
            parcours = {}
            for cote in ('pickup', 'dropoff'):
                gouvernorat = f'{cote}_governorate'
                parcours[gouvernorat] = validated_data.get(
                    gouvernorat, getattr(instance, gouvernorat))
                for axe in ('lat', 'lng'):
                    champ = f'{cote}_{axe}'
                    parcours[champ] = None if cote in deplacees else getattr(instance, champ)
            from ..routing import annotate_distance_and_route
            annotate_distance_and_route(parcours)
            validated_data.update(parcours)
        return super().update(instance, validated_data)
