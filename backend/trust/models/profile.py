"""Profil de confiance d'un utilisateur et son statut de vérification."""
import logging
from django.db import models
from django.conf import settings
from django.utils import timezone


logger = logging.getLogger('transporti')


class VerificationStatus(models.TextChoices):
    UNVERIFIED = 'UNVERIFIED', 'Unverified'
    PENDING = 'PENDING', 'Pending Review'
    PARTIALLY_REVIEWED = 'PARTIALLY_REVIEWED', 'Partially Reviewed'
    VERIFIED = 'VERIFIED', 'Verified'
    REJECTED = 'REJECTED', 'Rejected'
    SUSPENDED = 'SUSPENDED', 'Suspended'


class TrustProfile(models.Model):
    """
    Gatekeeper profile for Transporters.
    OWNS the verification state and cached trust score.
    """
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, 
        on_delete=models.CASCADE, 
        related_name='trust_profile'
    )
    verification_status = models.CharField(
        max_length=20, 
        choices=VerificationStatus.choices, 
        default=VerificationStatus.UNVERIFIED,
        db_index=True
    )
    
    # Cached trust score from analytics (0-100)
    trust_score = models.PositiveIntegerField(default=0, db_index=True)
    trust_score_updated_at = models.DateTimeField(null=True, blank=True)
    
    # Verification timestamps
    verified_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True, null=True)
    last_submitted_at = models.DateTimeField(null=True, blank=True)
    
    # Vehicle details (Blueprint §4 - Product Vision: transporter profile)
    vehicle_type = models.CharField(
        max_length=50, blank=True,
        help_text="e.g. Pickup, Van, Truck, Camion"
    )
    vehicle_capacity_kg = models.DecimalField(
        max_digits=8, decimal_places=1, null=True, blank=True,
        help_text="Max load capacity in kg"
    )
    # B-1 (lot 1, plan de mise a niveau du 26/08/2026) : le poids reste la
    # contrainte reglementaire et fait foi ; le volume est ce que l'utilisateur
    # se represente (« mon frigo rentre-t-il ? »). Les deux coexistent, le
    # volume est optionnel, et l'un n'est jamais deduit de l'autre — la densite
    # d'un chargement n'est pas connue de la plateforme.
    #
    # Ces champs alimentent le pre-remplissage de l'ecran de publication d'un
    # retour, qui conditionne la promesse des 30 secondes.
    vehicle_capacity_m3 = models.DecimalField(
        max_digits=7, decimal_places=2, null=True, blank=True,
        help_text="Vehicle load volume in m3. Optional — displayed only when "
                  "set, never derived from the weight."
    )
    vehicle_plate = models.CharField(max_length=20, blank=True)
    vehicle_photos = models.JSONField(
        default=list, blank=True,
        help_text="List of vehicle photo URLs"
    )
    insurance_valid_until = models.DateField(null=True, blank=True)
    
    # Service coverage
    service_areas = models.JSONField(
        default=list, blank=True,
        help_text="List of governorates served e.g. ['Tunis', 'Sousse', 'Sfax']"
    )
    specializations = models.JSONField(
        default=list, blank=True,
        help_text="e.g. ['furniture', 'electronics', 'fragile', 'construction']"
    )
    
    # Performance metrics (cached from analytics)
    response_time_avg_minutes = models.IntegerField(
        null=True, blank=True,
        help_text="Average response time to offers in minutes"
    )
    total_jobs_completed = models.IntegerField(default=0)
    completion_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=100.00,
        help_text="Percentage of accepted jobs completed successfully"
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['verification_status', 'trust_score']),
        ]

    def __str__(self):
        return f"{self.user.email} - {self.verification_status} (Score: {self.trust_score})"
    
    @property
    def is_verified(self) -> bool:
        return self.verification_status == VerificationStatus.VERIFIED
    
    @property
    def can_accept_jobs(self) -> bool:
        """Transporter can accept jobs only if verified."""
        return self.verification_status == VerificationStatus.VERIFIED
    
    def mark_verified(self) -> None:
        """Mark profile as verified."""
        self.verification_status = VerificationStatus.VERIFIED
        self.verified_at = timezone.now()
        self.rejection_reason = None
        self.save()
        
        logger.info(f"TRUST_PROFILE_VERIFIED: user_id={self.user_id}")
    
    def mark_rejected(self, reason: str) -> None:
        """Mark profile as rejected with reason."""
        self.verification_status = VerificationStatus.REJECTED
        self.rejection_reason = reason
        self.verified_at = None
        self.save()
        
        logger.info(f"TRUST_PROFILE_REJECTED: user_id={self.user_id}, reason={reason[:100]}")
    
    def mark_pending(self) -> None:
        """Mark profile as pending review."""
        self.verification_status = VerificationStatus.PENDING
        self.last_submitted_at = timezone.now()
        self.save()
        
        logger.info(f"TRUST_PROFILE_PENDING: user_id={self.user_id}")
