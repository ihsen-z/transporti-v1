"""Dérogations accordées par l'administration."""
import logging
from django.db import models
from django.conf import settings
from django.utils import timezone


logger = logging.getLogger('transporti')


class OverrideScope(models.TextChoices):
    """Scopes for trust overrides."""
    ESCROW = 'ESCROW', 'Allow Escrow Jobs'
    COD = 'COD', 'Allow COD Jobs'
    ACCEPT_OFFER = 'ACCEPT_OFFER', 'Allow Accepting Offers'
    ALL = 'ALL', 'Full Override (All Scopes)'


class TrustOverride(models.Model):
    """
    Admin-granted temporary trust override.
    Allows bypassing normal trust requirements for specific scopes.
    
    RULES:
    - Overrides are always logged
    - Expired overrides are auto-invalid (is_active computed)
    - Overrides can be revoked early
    - All business logic must check for active overrides
    """
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='trust_overrides'
    )
    
    scope = models.CharField(
        max_length=20,
        choices=OverrideScope.choices,
        db_index=True
    )
    
    granted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='granted_overrides'
    )
    granted_by_email = models.EmailField(
        blank=True,
        help_text="Preserved admin email for audit"
    )
    
    reason = models.TextField()
    
    # Validity period
    granted_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(db_index=True)
    
    # Revocation
    revoked = models.BooleanField(default=False)
    revoked_at = models.DateTimeField(null=True, blank=True)
    revoked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='revoked_overrides'
    )
    revoke_reason = models.TextField(blank=True)
    
    class Meta:
        indexes = [
            models.Index(fields=['user', 'scope', 'expires_at']),
            models.Index(fields=['user', 'revoked', 'expires_at']),
        ]
        ordering = ['-granted_at']
    
    def __str__(self):
        status = "ACTIVE" if self.is_active else "EXPIRED/REVOKED"
        return f"Override {self.scope} for {self.user.email} [{status}]"
    
    @property
    def is_active(self) -> bool:
        """Override is active if not revoked and not expired."""
        if self.revoked:
            return False
        return timezone.now() < self.expires_at
    
    @property
    def is_expired(self) -> bool:
        """Check if override has expired."""
        return timezone.now() >= self.expires_at
    
    def revoke(self, admin, reason: str) -> None:
        """Revoke this override."""
        self.revoked = True
        self.revoked_at = timezone.now()
        self.revoked_by = admin
        self.revoke_reason = reason
        self.save()
        
        logger.info(
            f"TRUST_OVERRIDE_REVOKED: override_id={self.id}, user_id={self.user_id}, "
            f"scope={self.scope}, admin_id={admin.id}, reason={reason[:50]}"
        )
