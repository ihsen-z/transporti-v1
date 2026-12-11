"""Création et modification d'une demande de transport."""
from rest_framework import serializers
from django.utils import timezone
from ..models import TransportJob


class TransportJobCreateSerializer(serializers.ModelSerializer):
    """
    Serializer for creating transport jobs.
    Client-only. Auto-sets owner and status.
    """
    class Meta:
        model = TransportJob
        fields = [
            'job_type', 'pickup_address', 'pickup_governorate', 'pickup_lat', 'pickup_lng',
            'dropoff_address', 'dropoff_governorate', 'dropoff_lat', 'dropoff_lng',
            'scheduled_time', 'specifications', 'description', 'photos',
            'price_tnd_min', 'price_tnd_max',
            'pickup_hint', 'dropoff_hint'
        ]
        # Lot 7.3 — les adresses sont devenues facultatives sur le MODELE pour
        # que la publication d'un retour tienne en moins de 4 saisies. Le canal
        # classique, lui, en a besoin : une demande cliente sans adresse de
        # retrait n'est pas realisable. La contrainte est donc reposee ici,
        # explicitement, plutot que subie par les deux canaux.
        extra_kwargs = {
            'pickup_address': {'required': True, 'allow_blank': False},
            'dropoff_address': {'required': True, 'allow_blank': False},
        }

    def validate_scheduled_time(self, value):
        if value < timezone.now():
            raise serializers.ValidationError("La date doit être dans le futur.")
        return value

    def create(self, validated_data):
        validated_data['owner'] = self.context['request'].user
        validated_data['status'] = TransportJob.Status.PUBLISHED
        # NSM: road distance and route geometry computed once server-side at
        # creation, jamais côté client.
        from ..routing import annotate_distance_and_route
        annotate_distance_and_route(validated_data)
        return super().create(validated_data)


class TransportJobUpdateSerializer(serializers.ModelSerializer):
    """
    Serializer for updating DRAFT jobs.
    """
    class Meta:
        model = TransportJob
        fields = [
            'job_type', 'pickup_address', 'pickup_lat', 'pickup_lng',
            'dropoff_address', 'dropoff_lat', 'dropoff_lng',
            'scheduled_time', 'specifications',
            'price_tnd_min', 'price_tnd_max', 'description', 'photos'
        ]

    def validate_scheduled_time(self, value):
        if value < timezone.now():
            raise serializers.ValidationError("La date doit être dans le futur.")
        return value


class JobActionSerializer(serializers.Serializer):
    """
    Generic serializer for job actions (publish, cancel, complete).
    """
    reason = serializers.CharField(required=False, allow_blank=True)
