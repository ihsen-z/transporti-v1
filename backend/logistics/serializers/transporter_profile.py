"""Profil public d'un transporteur."""
import logging
from django.core.exceptions import ObjectDoesNotExist
from rest_framework import serializers
from ..models import TransportJob, Offer


logger = logging.getLogger('transporti')


class TransporterProfileSerializer(serializers.ModelSerializer):
    """
    Public profile for transporters (Trust Signals).
    Used by clients to vetting before accepting offers.
    """
    first_name = serializers.CharField(source='user.first_name')
    last_name = serializers.CharField(source='user.last_name')
    email = serializers.SerializerMethodField()
    phone = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    bio = serializers.SerializerMethodField()
    joined_at = serializers.DateTimeField(source='user.date_joined', read_only=True)
    
    # Trust Profile Fields
    is_verified = serializers.BooleanField(read_only=True)
    trust_score = serializers.SerializerMethodField()
    vehicle_type = serializers.CharField(read_only=True)
    vehicle_capacity_kg = serializers.DecimalField(max_digits=8, decimal_places=1, read_only=True)
    # B-1 : volume optionnel. Reste None quand le transporteur ne l'a pas
    # renseigne — l'interface n'affiche alors que le poids, sans conversion.
    vehicle_capacity_m3 = serializers.DecimalField(max_digits=7, decimal_places=2, read_only=True)
    vehicle_photos = serializers.JSONField(read_only=True)
    service_areas = serializers.JSONField(read_only=True)
    specializations = serializers.JSONField(read_only=True)
    # B2 — computed from the canonical stats source (docs/DICTIONNAIRE_KPI.md),
    # no longer read from stale stored TrustProfile fields.
    completion_rate = serializers.SerializerMethodField()
    total_jobs_completed = serializers.SerializerMethodField()
    avg_response_time_min = serializers.IntegerField(source='response_time_avg_minutes', read_only=True)
    insurance_valid_until = serializers.DateField(read_only=True)
    
    # Reviews (Summary) — annotation-aware (PERF-T1)
    rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()

    # P2-08: Return trip activity
    return_trips_completed = serializers.SerializerMethodField()
    active_return_trips = serializers.SerializerMethodField()

    class Meta:
        from trust.models import TrustProfile
        model = TrustProfile
        fields = [
            'first_name', 'last_name', 'email', 'phone',
            'avatar_url', 'bio', 'joined_at',
            'is_verified', 'trust_score', 
            'vehicle_type', 'vehicle_capacity_kg', 'vehicle_capacity_m3',
            'vehicle_photos',
            'service_areas', 'specializations',
            'completion_rate', 'total_jobs_completed',
            'avg_response_time_min', 'insurance_valid_until',
            'rating', 'review_count',
            'return_trips_completed', 'active_return_trips',
        ]

    def _is_owner(self) -> bool:
        """Check if the requesting user is the profile owner."""
        return self.context.get('is_owner', False)

    def _job_stats(self, obj) -> dict:
        """K6/K7 from the canonical formulas — cached per serialization."""
        if not hasattr(self, '_cached_job_stats'):
            from ..models import TransportJob, Offer, JobEvent
            completed = Offer.objects.filter(
                transporter=obj.user, status='ACCEPTED',
                job__status=TransportJob.Status.COMPLETED
            ).count()
            # K7: COMPLETED / (COMPLETED + annulées transporteur) — annulations
            # tracées via JobEvent depuis le Sprint 6 (D4').
            cancelled = JobEvent.objects.filter(
                event='CANCELLED_BY_TRANSPORTER', actor=obj.user
            ).count()
            denom = completed + cancelled
            self._cached_job_stats = {
                'completed': completed,
                'completion_rate': round(completed / denom * 100, 2) if denom else None,
            }
        return self._cached_job_stats

    def get_total_jobs_completed(self, obj) -> int:
        return self._job_stats(obj)['completed']

    def get_completion_rate(self, obj):
        return self._job_stats(obj)['completion_rate']

    def get_email(self, obj) -> str:
        """Full email for owner, masked for others (SEC-T2)."""
        if self._is_owner():
            return obj.user.email
        email = obj.user.email or ''
        if '@' in email:
            local, domain = email.split('@', 1)
            masked_local = local[0] + '***' if local else '***'
            return f"{masked_local}@{domain}"
        return '***'

    def get_phone(self, obj) -> str:
        """Full phone for owner, masked for others (SEC-T2)."""
        if self._is_owner():
            return obj.user.phone or ''
        phone = obj.user.phone or ''
        if len(phone) >= 4:
            return phone[:4] + ' XX XXX ' + phone[-2:]
        return '***' if phone else ''

    def get_bio(self, obj) -> str:
        """Bio from user Profile (UX-T5)."""
        try:
            return obj.user.profile.bio or ''
        except ObjectDoesNotExist:
            return ''

    def get_avatar_url(self, obj) -> str:
        """Return avatar URL from ImageField or legacy URLField."""
        try:
            profile = obj.user.profile
            if profile.avatar and hasattr(profile.avatar, 'url'):
                request = self.context.get('request')
                if request:
                    return request.build_absolute_uri(profile.avatar.url)
                return profile.avatar.url
            if profile.avatar_url:
                return profile.avatar_url
        except ObjectDoesNotExist:
            pass  # pas de profil : cas normal, rien à signaler
        except Exception:
            logger.exception('TRANSPORTER_AVATAR_URL_FAILED: trust_profile_id=%s', obj.id)
        return ''

    def get_rating(self, obj) -> float:
        """Annotation-aware rating (PERF-T1)."""
        if hasattr(obj, '_avg_rating'):
            return round(float(obj._avg_rating), 1) if obj._avg_rating else 0.0
        from reviews.models import Review
        from django.db.models import Avg
        avg = Review.objects.filter(
            target=obj.user
        ).aggregate(avg=Avg('rating'))['avg']
        return round(float(avg), 1) if avg else 0.0
    def get_review_count(self, obj) -> int:
        """Annotation-aware review count (PERF-T1)."""
        if hasattr(obj, '_review_count'):
            return obj._review_count
        from reviews.models import Review
        return Review.objects.filter(target=obj.user).count()

    def get_trust_score(self, obj) -> int:
        """Dynamic trust score (BL-T1)."""
        try:
            from trust.transporter_trust import compute_transporter_trust_score
            result = compute_transporter_trust_score(obj)
            return result['score']
        except Exception:
            logger.exception('TRUST_SCORE_COMPUTE_FAILED: trust_profile_id=%s', obj.id)
            return obj.trust_score  # fallback to cached DB field

    def get_return_trips_completed(self, obj) -> int:
        """P2-08: Number of return trips this transporter has completed."""
        try:
            return TransportJob.objects.filter(
                owner=obj.user,
                is_return_trip=True,
                status='COMPLETED'
            ).count()
        except Exception:
            logger.exception('RETURN_TRIPS_COUNT_FAILED: trust_profile_id=%s', obj.id)
            return 0

    def get_active_return_trips(self, obj) -> int:
        """P2-08: Number of currently active return trip offers."""
        try:
            return TransportJob.objects.filter(
                owner=obj.user,
                is_return_trip=True,
                status='PUBLISHED'
            ).count()
        except Exception:
            logger.exception('ACTIVE_RETURN_TRIPS_COUNT_FAILED: trust_profile_id=%s', obj.id)
            return 0
