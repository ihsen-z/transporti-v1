"""Politique de confiance : règles applicables à une catégorie d'utilisateurs."""
import logging
from django.db import models


logger = logging.getLogger('transporti')


class PolicyCategory(models.TextChoices):
    """Categories for trust policies."""
    DEFAULT = 'DEFAULT', 'Default Policy'
    VIP = 'VIP', 'VIP Partners'
    PARTNER = 'PARTNER', 'Strategic Partners'


class TrustPolicy(models.Model):
    """
    Single source of truth for trust thresholds.
    
    RULES:
    - Only one active policy per applies_to category
    - DEFAULT policy must always exist
    - Used to configure minimum trust scores for different operations
    
    SAFETY:
    - Scores must be 0-100
    - Cannot set scores that would block all users
    - DEFAULT policy cannot be deleted
    """
    # Maximum allowed score (prevents blocking everyone)
    MAX_SAFE_SCORE = 95
    
    name = models.CharField(max_length=100, unique=True)
    
    # Minimum trust scores for different operations
    min_score_escrow = models.PositiveIntegerField(
        default=0,
        help_text="Minimum trust score required for escrow jobs (0-100)"
    )
    min_score_cod = models.PositiveIntegerField(
        default=50,
        help_text="Minimum trust score required for COD jobs (0-100)"
    )
    min_score_visibility = models.PositiveIntegerField(
        default=0,
        help_text="Minimum trust score for visibility in listings (0-100)"
    )
    
    # Which category this policy applies to
    applies_to = models.CharField(
        max_length=20,
        choices=PolicyCategory.choices,
        default=PolicyCategory.DEFAULT,
        db_index=True
    )
    
    is_active = models.BooleanField(default=False, db_index=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name_plural = "Trust Policies"
        constraints = [
            # Only one active policy per category
            models.UniqueConstraint(
                fields=['applies_to'],
                condition=models.Q(is_active=True),
                name='unique_active_policy_per_category'
            ),
        ]
        indexes = [
            models.Index(fields=['applies_to', 'is_active']),
        ]
    
    def __str__(self):
        status = "ACTIVE" if self.is_active else "inactive"
        return f"{self.name} ({self.applies_to}) [{status}]"
    
    def clean(self):
        """Validate policy values."""
        from django.core.exceptions import ValidationError
        
        errors = {}
        
        # Validate score ranges (0-100)
        for field in ['min_score_escrow', 'min_score_cod', 'min_score_visibility']:
            value = getattr(self, field, 0) or 0
            if value < 0 or value > 100:
                errors[field] = f"Score must be between 0 and 100 (got {value})"
                logger.warning(
                    f"TRUST_POLICY_INVALID: policy={self.name}, field={field}, "
                    f"value={value}, reason=out_of_range"
                )
        
        # Check for dangerous values that would block most/all users
        if self.is_active and self.applies_to == PolicyCategory.DEFAULT:
            dangerous_fields = []
            
            if (self.min_score_escrow or 0) > self.MAX_SAFE_SCORE:
                dangerous_fields.append(f"min_score_escrow={self.min_score_escrow}")
            if (self.min_score_cod or 0) > self.MAX_SAFE_SCORE:
                dangerous_fields.append(f"min_score_cod={self.min_score_cod}")
            if (self.min_score_visibility or 0) > self.MAX_SAFE_SCORE:
                dangerous_fields.append(f"min_score_visibility={self.min_score_visibility}")
            
            if dangerous_fields:
                logger.error(
                    f"TRUST_POLICY_DANGEROUS_CHANGE: policy={self.name}, "
                    f"dangerous_values={dangerous_fields}"
                )
                raise ValidationError(
                    f"Dangerous policy values would block most users: {', '.join(dangerous_fields)}. "
                    f"Maximum safe score is {self.MAX_SAFE_SCORE}."
                )
        
        if errors:
            raise ValidationError(errors)
    
    def save(self, *args, **kwargs):
        """Validate and save, ensuring DEFAULT policy integrity."""
        # Run validation
        self.clean()
        
        # If activating this policy, deactivate others in same category
        if self.is_active:
            TrustPolicy.objects.filter(
                applies_to=self.applies_to,
                is_active=True
            ).exclude(pk=self.pk).update(is_active=False)
        
        super().save(*args, **kwargs)
    
    def delete(self, *args, **kwargs):
        """Prevent deletion of the only active DEFAULT policy."""
        if self.is_active and self.applies_to == PolicyCategory.DEFAULT:
            # Check if there's another policy that can take over
            other_default = TrustPolicy.objects.filter(
                applies_to=PolicyCategory.DEFAULT
            ).exclude(pk=self.pk).first()
            
            if not other_default:
                logger.error(
                    f"TRUST_POLICY_DELETE_BLOCKED: policy={self.name}, "
                    f"reason=last_default_policy"
                )
                raise ValueError(
                    "Cannot delete the only DEFAULT policy. "
                    "Create another DEFAULT policy first."
                )
        
        super().delete(*args, **kwargs)
    
    @classmethod
    def get_active_policy(cls, category: str = PolicyCategory.DEFAULT) -> 'TrustPolicy':
        """Get current active policy for category, falls back to DEFAULT."""
        try:
            return cls.objects.get(applies_to=category, is_active=True)
        except cls.DoesNotExist:
            # Fall back to DEFAULT
            if category != PolicyCategory.DEFAULT:
                return cls.get_active_policy(PolicyCategory.DEFAULT)
            # Create DEFAULT if missing
            return cls.objects.create(
                name='Default Trust Policy',
                applies_to=PolicyCategory.DEFAULT,
                is_active=True,
                min_score_escrow=0,
                min_score_cod=50,
                min_score_visibility=0
            )
    
    @classmethod
    def ensure_default_exists(cls) -> 'TrustPolicy':
        """Ensure DEFAULT policy exists (can be called at startup)."""
        return cls.get_active_policy(PolicyCategory.DEFAULT)
