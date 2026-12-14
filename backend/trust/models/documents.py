"""Pièces justificatives envoyées pour vérification."""
from datetime import timedelta
from django.db import models
from django.conf import settings
from django.utils import timezone
from .profile import TrustProfile


class DocumentType(models.TextChoices):
    # --- CIN (existing) ---
    CIN_FRONT = 'CIN_FRONT', 'National ID (Front)'
    CIN_BACK = 'CIN_BACK', 'National ID (Back)'
    # --- Driving License (recto/verso) ---
    LICENSE_FRONT = 'LICENSE_FRONT', 'Driving License (Front)'
    LICENSE_BACK = 'LICENSE_BACK', 'Driving License (Back)'
    # --- Vehicle Registration (recto/verso) ---
    CARTE_GRISE_FRONT = 'CARTE_GRISE_FRONT', 'Vehicle Registration (Front)'
    CARTE_GRISE_BACK = 'CARTE_GRISE_BACK', 'Vehicle Registration (Back)'
    # --- Insurance (recto/verso) ---
    INSURANCE_FRONT = 'INSURANCE_FRONT', 'Insurance Certificate (Front)'
    INSURANCE_BACK = 'INSURANCE_BACK', 'Insurance Certificate (Back)'
    # --- Selfie ---
    SELFIE = 'SELFIE', 'Selfie with ID'
    # --- Legacy types (kept for backward compatibility, not shown in new uploads) ---
    CARTE_GRISE = 'CARTE_GRISE', 'Vehicle Registration (Legacy)'
    INSURANCE = 'INSURANCE', 'Insurance Certificate (Legacy)'
    LICENSE = 'LICENSE', 'Business License (Legacy)'


class VerificationDocument(models.Model):
    """
    Secure storage reference for verification docs.
    """
    profile = models.ForeignKey(
        TrustProfile, 
        on_delete=models.CASCADE, 
        related_name='documents'
    )
    document_type = models.CharField(max_length=20, choices=DocumentType.choices)
    
    # Security: Encrypted storage references
    s3_key = models.CharField(max_length=255)  # Path in secure bucket
    encryption_iv = models.CharField(max_length=64)  # Initialization Vector for AES
    file_hash = models.CharField(max_length=64)  # SHA-256 for integrity check
    
    uploaded_at = models.DateTimeField(auto_now_add=True)
    is_valid = models.BooleanField(default=False)  # Marked by Admin

    # WS-H — date d'expiration du document (permis, assurance, carte grise…).
    # Nullable : la CIN et le selfie n'expirent pas.
    expires_at = models.DateField(null=True, blank=True)

    # Per-document review tracking (added for admin per-doc review feature)
    rejection_reason = models.TextField(blank=True, default='')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_documents',
    )

    # WS-H — types de documents soumis à expiration (permis, assurance,
    # carte grise). La CIN et le selfie n'expirent pas et restent hors liste.
    EXPIRING_TYPES = {
        'LICENSE', 'LICENSE_FRONT', 'LICENSE_BACK',
        'INSURANCE', 'INSURANCE_FRONT', 'INSURANCE_BACK',
        'CARTE_GRISE', 'CARTE_GRISE_FRONT', 'CARTE_GRISE_BACK',
    }
    # Seuil d'alerte : un document expire « bientôt » sous 30 jours.
    EXPIRY_WARNING_DAYS = 30

    class Meta:
        indexes = [
            models.Index(fields=['profile', 'document_type']),
        ]

    def __str__(self):
        return f"{self.profile.user.email} - {self.document_type}"

    @property
    def is_expired(self) -> bool:
        """True si la date d'expiration du document est passée."""
        if not self.expires_at:
            return False
        return self.expires_at < timezone.localdate()

    @property
    def expires_soon(self) -> bool:
        """True si le document expire dans les 30 prochains jours (pas encore expiré)."""
        if not self.expires_at:
            return False
        today = timezone.localdate()
        return today <= self.expires_at <= today + timedelta(days=self.EXPIRY_WARNING_DAYS)
