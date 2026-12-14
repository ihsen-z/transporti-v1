"""Demande de vérification soumise à l'administration."""
import logging
from django.db import models
from django.conf import settings
from django.utils import timezone
from .documents import DocumentType
from .profile import TrustProfile


logger = logging.getLogger('transporti')


class RequestStatus(models.TextChoices):
    PENDING = 'PENDING', 'Pending Review'
    APPROVED = 'APPROVED', 'Approved'
    REJECTED = 'REJECTED', 'Rejected'


class TrustVerificationRequest(models.Model):
    """
    Verification request submitted by transporter.
    Only one PENDING request per profile allowed.
    
    Workflow:
    1. Transporter submits request with documents
    2. Admin reviews and approves/rejects
    3. TrustProfile updated accordingly
    """
    trust_profile = models.ForeignKey(
        TrustProfile,
        on_delete=models.CASCADE,
        related_name='verification_requests'
    )
    
    # Document(s) submitted - can reference multiple
    document_type = models.CharField(max_length=20, choices=DocumentType.choices)
    document_file = models.FileField(
        upload_to='verification_docs/%Y/%m/',
        help_text="Upload verification document"
    )
    
    # Status
    status = models.CharField(
        max_length=20,
        choices=RequestStatus.choices,
        default=RequestStatus.PENDING,
        db_index=True
    )
    
    # Admin review
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_verifications'
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_notes = models.TextField(blank=True)
    
    # Timestamps
    submitted_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        indexes = [
            models.Index(fields=['trust_profile', 'status']),
            models.Index(fields=['status', 'submitted_at']),
        ]
        constraints = [
            # Only one PENDING request per profile
            models.UniqueConstraint(
                fields=['trust_profile'],
                condition=models.Q(status='PENDING'),
                name='unique_pending_verification_per_profile'
            ),
        ]
        ordering = ['-submitted_at']
    
    def __str__(self):
        return f"Request #{self.id} - {self.trust_profile.user.email} ({self.status})"
    
    def approve(self, admin_user, notes: str = '') -> None:
        """Admin approves the request."""
        self.status = RequestStatus.APPROVED
        self.reviewed_by = admin_user
        self.reviewed_at = timezone.now()
        self.review_notes = notes
        self.save()
        
        # Update trust profile
        self.trust_profile.mark_verified()
        
        logger.info(
            f"TRUST_VERIFICATION_APPROVED: request_id={self.id}, "
            f"user_id={self.trust_profile.user_id}, admin_id={admin_user.id}"
        )
    
    def reject(self, admin_user, reason: str) -> None:
        """Admin rejects the request."""
        self.status = RequestStatus.REJECTED
        self.reviewed_by = admin_user
        self.reviewed_at = timezone.now()
        self.review_notes = reason
        self.save()
        
        # Update trust profile
        self.trust_profile.mark_rejected(reason)
        
        logger.info(
            f"TRUST_VERIFICATION_REJECTED: request_id={self.id}, "
            f"user_id={self.trust_profile.user_id}, admin_id={admin_user.id}"
        )
