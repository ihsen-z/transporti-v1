"""Profil d'un client."""
import logging
from django.core.exceptions import ObjectDoesNotExist
from rest_framework import serializers
from ..models import TransportJob, Offer


logger = logging.getLogger('transporti')


class ClientProfileUpdateSerializer(serializers.Serializer):
    """
    Validation serializer for PATCH /api/client/profile/me/.
    Email is NOT included — email changes require a separate verified flow.
    """
    first_name = serializers.CharField(min_length=2, max_length=50, required=False)
    last_name = serializers.CharField(min_length=2, max_length=50, required=False)
    phone = serializers.RegexField(
        regex=r'^\+?216?\d{8}$',
        max_length=20,
        required=False,
        allow_blank=True,
        error_messages={'invalid': 'Format téléphone invalide. Exemple: +21612345678'}
    )
    bio = serializers.CharField(max_length=500, required=False, allow_blank=True)
    address_summary = serializers.CharField(max_length=255, required=False, allow_blank=True)


class ClientProfileSerializer(serializers.Serializer):
    """
    Public profile for clients.
    Returns user info + activity stats.
    Masks email/phone for non-owners (privacy protection).
    """
    first_name = serializers.CharField()
    last_name = serializers.CharField()
    email = serializers.SerializerMethodField()
    phone = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    joined_at = serializers.DateTimeField(source='date_joined')
    role = serializers.CharField()
    bio = serializers.SerializerMethodField()
    address_summary = serializers.SerializerMethodField()

    # Computed stats
    total_jobs_posted = serializers.SerializerMethodField()
    completed_jobs = serializers.SerializerMethodField()
    active_jobs = serializers.SerializerMethodField()
    total_offers_received = serializers.SerializerMethodField()

    # Reviews
    rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()

    # Trust Score (visible by both client and transporters — BL5)
    client_trust_score = serializers.SerializerMethodField()

    def _is_owner(self) -> bool:
        """Check if the requesting user is the profile owner."""
        return self.context.get('is_owner', False)

    def get_email(self, obj) -> str:
        """Full email for owner, masked for others."""
        if self._is_owner():
            return obj.email
        email = obj.email or ''
        if '@' in email:
            local, domain = email.split('@', 1)
            masked_local = local[0] + '***' if local else '***'
            return f"{masked_local}@{domain}"
        return '***'

    def get_phone(self, obj) -> str:
        """Full phone for owner, masked for others."""
        if self._is_owner():
            return obj.phone or ''
        phone = obj.phone or ''
        if len(phone) >= 4:
            return phone[:4] + ' XX XXX ' + phone[-2:]
        return '***' if phone else ''

    def get_avatar_url(self, obj) -> str:
        try:
            profile = obj.profile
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
            logger.exception('CLIENT_AVATAR_URL_FAILED: user_id=%s', obj.id)
        return ''

    def get_bio(self, obj) -> str:
        try:
            return obj.profile.bio or ''
        except ObjectDoesNotExist:
            return ''

    def get_address_summary(self, obj) -> str:
        try:
            return obj.profile.address_summary or ''
        except ObjectDoesNotExist:
            return ''

    def get_total_jobs_posted(self, obj) -> int:
        # Use pre-computed annotation if available (from view queryset)
        if hasattr(obj, '_total_jobs_posted'):
            return obj._total_jobs_posted
        return TransportJob.objects.filter(owner=obj).count()

    def get_completed_jobs(self, obj) -> int:
        if hasattr(obj, '_completed_jobs'):
            return obj._completed_jobs
        return TransportJob.objects.filter(
            owner=obj, status='COMPLETED'
        ).count()

    def get_active_jobs(self, obj) -> int:
        if hasattr(obj, '_active_jobs'):
            return obj._active_jobs
        return TransportJob.objects.filter(
            owner=obj, status__in=['PUBLISHED', 'MATCHED', 'IN_PROGRESS']
        ).count()

    def get_total_offers_received(self, obj) -> int:
        if hasattr(obj, '_total_offers_received'):
            return obj._total_offers_received
        from logistics.models import Offer
        return Offer.objects.filter(job__owner=obj).count()

    def get_rating(self, obj) -> float:
        if hasattr(obj, '_avg_rating'):
            return round(float(obj._avg_rating), 1) if obj._avg_rating else 0.0
        from reviews.models import Review
        from django.db.models import Avg
        avg = Review.objects.filter(
            target=obj
        ).aggregate(avg=Avg('rating'))['avg']
        return round(float(avg), 1) if avg else 0.0

    def get_review_count(self, obj) -> int:
        if hasattr(obj, '_review_count'):
            return obj._review_count
        from reviews.models import Review
        return Review.objects.filter(target=obj).count()

    def get_client_trust_score(self, obj) -> dict:
        """Compute client trust score (visible by both owner and visitors)."""
        from trust.client_trust import compute_client_trust_score
        return compute_client_trust_score(obj)
