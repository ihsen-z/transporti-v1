"""Lecture d'une offre, en liste et en détail."""
from rest_framework import serializers
from ..models import Offer
from ..address_privacy import user_from_context, visible_address


class OfferListSerializer(serializers.ModelSerializer):
    """
    Read-only serializer for offer listings.
    Includes transporter trust badge for client-facing visibility,
    and job details for the transporter's "Mes Offres" page.
    """
    transporter_name = serializers.SerializerMethodField()
    transporter_id = serializers.IntegerField(source='transporter.id', read_only=True)
    transporter_rating = serializers.SerializerMethodField()
    transporter_verified = serializers.SerializerMethodField()
    transporter_jobs_count = serializers.SerializerMethodField()
    transporter_completion_rate = serializers.SerializerMethodField()
    transporter_moving_specialist = serializers.SerializerMethodField()
    transporter_avatar = serializers.SerializerMethodField()
    transporter_trust_score = serializers.SerializerMethodField()
    trust_badge = serializers.SerializerMethodField()
    has_worked_together = serializers.SerializerMethodField()
    past_jobs_count = serializers.SerializerMethodField()

    # Job details for transporter's offer tracking view
    # Adresse exacte seulement une fois l'offre acceptée (address_privacy).
    job_pickup = serializers.SerializerMethodField()
    job_dropoff = serializers.SerializerMethodField()
    job_type = serializers.CharField(source='job.job_type', read_only=True)
    job_date = serializers.DateTimeField(source='job.scheduled_time', read_only=True)
    # Nature du job. Le front construit l'URL canonique du job
    # (/demandes/<id> ou /trajets/<id>) depuis cette ligne d'offre, sans
    # avoir a recharger le job pour la connaitre.
    job_is_return_trip = serializers.BooleanField(
        source='job.is_return_trip', read_only=True
    )
    client_name = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = [
            'id', 'job', 'status', 'total_price', 'price_net',
            'commission_amount', 'message',
            'job_pickup', 'job_dropoff', 'job_type', 'job_date',
            'job_is_return_trip',
            'client_name',
            'transporter_id', 'transporter_name', 'transporter_rating',
            'transporter_verified', 'transporter_jobs_count',
            'transporter_completion_rate', 'transporter_moving_specialist',
            'transporter_avatar', 'transporter_trust_score',
            'trust_badge',
            'has_worked_together', 'past_jobs_count',
            'valid_until', 'created_at'
        ]
        read_only_fields = fields

    def get_job_pickup(self, obj) -> str:
        return visible_address(user_from_context(self.context), obj.job, 'pickup')

    def get_job_dropoff(self, obj) -> str:
        return visible_address(user_from_context(self.context), obj.job, 'dropoff')

    def get_transporter_name(self, obj) -> str:
        return f"{obj.transporter.first_name} {obj.transporter.last_name[0]}."

    def get_transporter_rating(self, obj) -> float:
        from reviews.models import Review
        from django.db.models import Avg
        avg = Review.objects.filter(
            target=obj.transporter
        ).aggregate(avg=Avg('rating'))['avg']
        return round(float(avg), 1) if avg else 0.0

    def get_transporter_verified(self, obj) -> bool:
        return getattr(obj.transporter, 'is_verified', False)

    def get_transporter_jobs_count(self, obj) -> int:
        try:
            return obj.transporter.trust_profile.completed_jobs
        except Exception:
            return 0

    def get_transporter_completion_rate(self, obj):
        try:
            tp = obj.transporter.trust_profile
            total = tp.completed_jobs + tp.cancelled_jobs
            if total > 0:
                return round((tp.completed_jobs / total) * 100)
            return None
        except Exception:
            return None

    def get_transporter_moving_specialist(self, obj) -> bool:
        try:
            specs = obj.transporter.trust_profile.specializations or []
            return 'MOVING' in specs or 'moving' in [s.lower() for s in specs]
        except Exception:
            return False

    def get_transporter_avatar(self, obj):
        try:
            if hasattr(obj.transporter, 'profile') and obj.transporter.profile.avatar:
                return obj.transporter.profile.avatar.url
        except Exception:
            pass
        return None

    def get_transporter_trust_score(self, obj) -> int | None:
        """Dynamic trust score for decision-making (P1-01)."""
        try:
            from trust.transporter_trust import compute_transporter_trust_score
            return compute_transporter_trust_score(obj.transporter)
        except Exception:
            return None

    def get_trust_badge(self, obj) -> dict:
        """Get trust badge for transporter (read-only exposure)."""
        from logistics.services import get_transporter_trust_badge
        return get_transporter_trust_badge(obj.transporter)

    def get_client_name(self, obj) -> str:
        """Job owner's name — visible to transporter for accepted offers."""
        owner = obj.job.owner
        name = f"{owner.first_name} {owner.last_name}".strip()
        return name or owner.email.split('@')[0]

    def get_has_worked_together(self, obj) -> bool:
        """P2-07: Check if transporter has completed jobs for this client before."""
        try:
            client = obj.job.owner
            return Offer.objects.filter(
                transporter=obj.transporter,
                job__owner=client,
                status='ACCEPTED',
                job__status='COMPLETED'
            ).exclude(job=obj.job).exists()
        except Exception:
            return False

    def get_past_jobs_count(self, obj) -> int:
        """P2-07: Number of past completed jobs between this pair."""
        try:
            client = obj.job.owner
            return Offer.objects.filter(
                transporter=obj.transporter,
                job__owner=client,
                status='ACCEPTED',
                job__status='COMPLETED'
            ).exclude(job=obj.job).count()
        except Exception:
            return 0


class OfferDetailSerializer(serializers.ModelSerializer):
    """
    Detailed offer view with transporter info and trust status.
    """
    transporter = serializers.SerializerMethodField()
    job_summary = serializers.SerializerMethodField()
    trust_badge = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = [
            'id', 'status', 'total_price', 'price_net', 'commission_amount',
            'message', 'valid_until', 'transporter', 'trust_badge',
            'job_summary', 'created_at'
        ]
        read_only_fields = fields

    def get_transporter(self, obj) -> dict:
        return {
            'id': obj.transporter.id,
            'name': f"{obj.transporter.first_name} {obj.transporter.last_name}",
            'phone': obj.transporter.phone if obj.status == 'ACCEPTED' else None
        }
    
    def get_trust_badge(self, obj) -> dict:
        """Get trust badge for transporter (read-only exposure)."""
        from logistics.services import get_transporter_trust_badge
        return get_transporter_trust_badge(obj.transporter)

    def get_job_summary(self, obj) -> dict:
        return {
            'id': obj.job.id,
            'type': obj.job.job_type,
            'pickup': visible_address(user_from_context(self.context), obj.job, 'pickup'),
            'dropoff': visible_address(user_from_context(self.context), obj.job, 'dropoff'),
        }
