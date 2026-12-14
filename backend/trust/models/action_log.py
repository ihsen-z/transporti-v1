"""Journal des actions de confiance."""
from django.db import models
from django.conf import settings
from .profile import VerificationStatus


class TrustActionType(models.TextChoices):
    """Admin trust control actions."""
    VERIFY = 'VERIFY', 'Verify User'
    REJECT = 'REJECT', 'Reject User'
    SUSPEND = 'SUSPEND', 'Suspend User'
    RESTORE = 'RESTORE', 'Restore User'
    SCORE_UPDATE = 'SCORE_UPDATE', 'Score Updated'
    AUTO_VERIFY = 'AUTO_VERIFY', 'Auto-Verified'


class TrustActionLog(models.Model):
    """
    Immutable audit log for admin trust control actions.
    NO UPDATE OR DELETE ALLOWED.
    
    Tracks:
    - Admin actions (verify, reject, suspend, restore)
    - Trust score changes
    - Status transitions with reasons
    """
    admin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='trust_admin_actions'
    )
    admin_email = models.EmailField(
        blank=True,
        help_text="Preserved email for audit even if admin deleted"
    )
    
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='trust_action_logs'
    )
    user_email = models.EmailField(
        blank=True,
        help_text="Preserved email for audit even if user deleted"
    )
    
    action = models.CharField(
        max_length=20,
        choices=TrustActionType.choices,
        db_index=True
    )
    
    # Status transition
    previous_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        blank=True
    )
    new_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        blank=True
    )
    
    # Context
    reason = models.TextField(blank=True)
    metadata = models.JSONField(default=dict)
    
    # Request info (optional)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    
    # Immutable timestamp
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    
    class Meta:
        indexes = [
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['admin', 'created_at']),
            models.Index(fields=['action', 'created_at']),
        ]
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.action}: {self.user_email} by {self.admin_email} @ {self.created_at}"
    
    def save(self, *args, **kwargs):
        """Prevent updates to existing records."""
        if self.pk:
            raise ValueError("TrustActionLog entries cannot be modified.")
        super().save(*args, **kwargs)
    
    def delete(self, *args, **kwargs):
        """Prevent deletion."""
        raise ValueError("TrustActionLog entries cannot be deleted.")
