"""
Dispute Serializers - Transporti V1
Explicit serializers per action for clean API contracts.
"""
from rest_framework import serializers
from logistics.models import TransportJob
from .models import Dispute


class DisputeCreateSerializer(serializers.Serializer):
    """
    Client/Transporter: Create a new dispute.
    """
    job_id = serializers.IntegerField(required=True)
    reason = serializers.ChoiceField(choices=Dispute.Reason.choices, required=True)
    description = serializers.CharField(min_length=20, max_length=2000, required=True)


class DisputeEligibleJobSerializer(serializers.ModelSerializer):
    """Une mission dans le sélecteur d'ouverture d'un litige."""

    class Meta:
        model = TransportJob
        fields = [
            'id', 'job_type', 'status', 'is_return_trip',
            'pickup_address', 'dropoff_address',
            'pickup_governorate', 'dropoff_governorate', 'created_at',
        ]
        read_only_fields = fields


class DisputeListSerializer(serializers.ModelSerializer):
    """
    Read-only serializer for dispute listings.
    """
    opened_by_name = serializers.SerializerMethodField()
    job_summary = serializers.SerializerMethodField()
    
    class Meta:
        model = Dispute
        fields = [
            'id', 'job', 'reason', 'status', 'description',
            'opened_by', 'opened_by_name', 'job_summary',
            'created_at', 'resolved_at'
        ]
        read_only_fields = fields
    
    def get_opened_by_name(self, obj) -> str:
        first = obj.opened_by.first_name or ''
        last = obj.opened_by.last_name or ''
        if first and last:
            return f"{first} {last[0]}."
        return first or last or obj.opened_by.email.split('@')[0]
    
    def get_job_summary(self, obj) -> dict:
        return {
            'id': obj.job.id,
            'type': obj.job.job_type,
            'status': obj.job.status,
            'pickup': getattr(obj.job, 'pickup_address', ''),
            'dropoff': getattr(obj.job, 'dropoff_address', ''),
            # Nature du job. Le front en a besoin pour construire l'URL
            # canonique du job (/demandes/<id> ou /trajets/<id>) SANS avoir a
            # le recharger : sans ce champ il devait passer par une route de
            # resolution qui affiche un ecran d'attente avant de rediriger.
            'is_return_trip': obj.job.is_return_trip,
        }


class DisputeDetailSerializer(serializers.ModelSerializer):
    """
    Detailed view with resolution info.
    """
    opened_by_name = serializers.SerializerMethodField()
    resolved_by_name = serializers.SerializerMethodField()
    job_summary = serializers.SerializerMethodField()
    
    class Meta:
        model = Dispute
        fields = [
            'id', 'job', 'reason', 'status', 'description',
            'opened_by', 'opened_by_name',
            'resolved_by', 'resolved_by_name',
            'resolution_notes', 'resolution_outcome', 'job_summary',
            'created_at', 'updated_at', 'resolved_at'
        ]
        read_only_fields = fields
    
    def get_opened_by_name(self, obj) -> str:
        return f"{obj.opened_by.first_name} {obj.opened_by.last_name}"
    
    def get_resolved_by_name(self, obj) -> str:
        if obj.resolved_by:
            return f"{obj.resolved_by.first_name} {obj.resolved_by.last_name}"
        return None
    
    def get_job_summary(self, obj) -> dict:
        return {
            'id': obj.job.id,
            'type': obj.job.job_type,
            'status': obj.job.status,
            'pickup': obj.job.pickup_address,
            'dropoff': obj.job.dropoff_address,
            # Voir DisputeListSerializer.get_job_summary : sert a construire
            # l'URL canonique du job sans rechargement.
            'is_return_trip': obj.job.is_return_trip,
        }


class DisputeActionSerializer(serializers.Serializer):
    """
    Moderator: Action on dispute (investigate/resolve/reject).
    """
    resolution_notes = serializers.CharField(
        min_length=10,
        max_length=2000,
        required=False,
        help_text="Required for resolve/reject actions"
    )
    # L1 — structured financial outcome for the resolve action (optional; when
    # omitted the resolution is note-only, i.e. NONE — historical behaviour).
    resolution_outcome = serializers.ChoiceField(
        choices=Dispute.ResolutionOutcome.choices,
        required=False,
        help_text="Escrow outcome for resolve: NONE/REFUND_CLIENT/RELEASE_TRANSPORTER/SPLIT",
    )
    # Required only for the SPLIT outcome — the client's refunded share.
    refund_amount = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=0,
        required=False,
        help_text="Client share (SPLIT only): 0 < amount < escrow total",
    )
