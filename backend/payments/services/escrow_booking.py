"""Création du séquestre à la réservation et activation de la mission au paiement."""
import logging
from django.db import transaction
from django.utils import timezone
from ..models import EscrowTransaction
from logistics.models import TransportJob, Offer


# Logger for payment operations
logger = logging.getLogger('payments')


@transaction.atomic
def activate_job_on_payment(escrow: EscrowTransaction) -> bool:
    """
    D3 (escrow strict): once the escrow is HELD, move the job MATCHED → IN_PROGRESS.

    Returns True if the transition happened.
    """
    job = TransportJob.objects.select_for_update().get(id=escrow.booking_reference_id)
    if job.status != TransportJob.Status.MATCHED:
        return False

    job.status = TransportJob.Status.IN_PROGRESS
    job.save()
    logger.info(f"JOB_ACTIVATED_ON_PAYMENT: job_id={job.id}, escrow_id={escrow.id}")

    # System message + notifications (best effort)
    try:
        from messaging.services import get_or_create_conversation, send_system_message
        get_or_create_conversation(job)
        send_system_message(
            job,
            "Paiement sécurisé reçu — la mission peut démarrer.\n"
            "Le montant est séquestré et sera libéré après confirmation de la livraison.",
            actor=None,
            code='PAYMENT_SECURED',
        )
    except Exception:
        logger.exception('PAYMENT_SECURED_MESSAGE_FAILED: job_id=%s', job.id)

    try:
        from notifications.services import notify
        accepted = job.offers.filter(status='ACCEPTED').select_related('transporter').first()
        if accepted:
            notify(
                user=accepted.transporter,
                notification_type='ESCROW_HELD',
                title='Paiement sécurisé — mission démarrée',
                message=f'Le client a payé. La mission #{job.id} est maintenant en cours.',
                metadata={'job_id': job.id},
            )
    except Exception:
        logger.exception('PAYMENT_SECURED_NOTIFICATION_FAILED: job_id=%s', job.id)

    return True


@transaction.atomic
def create_escrow_on_booking(job: TransportJob, offer: Offer, gateway_ref: str = None) -> EscrowTransaction:
    """
    Creates HELD escrow when client accepts an offer (digital payment).
    
    TRUST GUARD: Transporter must be VERIFIED.
    
    Args:
        job: The transport job
        offer: The accepted offer
        gateway_ref: External payment gateway reference
    
    Returns:
        EscrowTransaction in HELD status
    
    Raises:
        ValueError: If job already has escrow, invalid state, or trust check fails
    """
    from trust.models import TrustProfile, VerificationStatus
    from trust.services_admin import has_active_override
    
    # === TRUST GUARD: Escrow requires VERIFIED transporter (override supported) ===
    transporter = offer.transporter
    try:
        trust_profile = TrustProfile.objects.get(user=transporter)
        if trust_profile.verification_status != VerificationStatus.VERIFIED:
            # Check for ESCROW override
            if has_active_override(transporter, 'ESCROW'):
                logger.info(
                    f"TRUST_ESCROW_OVERRIDE: job_id={job.id}, transporter_id={transporter.id}, "
                    f"status={trust_profile.verification_status}"
                )
            else:
                logger.error(
                    f"TRUST_ESCROW_BLOCKED: job_id={job.id}, transporter_id={transporter.id}, "
                    f"status={trust_profile.verification_status}"
                )
                raise ValueError(
                    f"Escrow blocked: Transporter not verified (status: {trust_profile.verification_status})"
                )
        else:
            logger.info(
                f"TRUST_PAYMENT_ALLOWED: type=escrow, job_id={job.id}, "
                f"transporter_id={transporter.id}, trust_score={trust_profile.trust_score}"
            )
    except TrustProfile.DoesNotExist:
        # Check for override even without profile
        if has_active_override(transporter, 'ESCROW'):
            logger.info(
                f"TRUST_ESCROW_OVERRIDE: job_id={job.id}, transporter_id={transporter.id}, "
                f"reason=no_profile_but_override"
            )
        else:
            logger.error(
                f"TRUST_ESCROW_BLOCKED: job_id={job.id}, transporter_id={transporter.id}, "
                f"reason=no_trust_profile"
            )
            raise ValueError("Escrow blocked: Transporter has no trust profile")
    
    # State validation
    if job.status != TransportJob.Status.IN_PROGRESS:
        logger.warning(f"Escrow creation rejected: job {job.id} in invalid status {job.status}")
        raise ValueError(f"Cannot create escrow for job in status: {job.status}")
    
    if EscrowTransaction.objects.filter(booking_reference=job).exists():
        logger.warning(f"Escrow creation rejected: duplicate for job {job.id}")
        raise ValueError(f"Escrow already exists for job {job.id}")
    
    # Create escrow
    escrow = EscrowTransaction.objects.create(
        booking_reference=job,
        status=EscrowTransaction.Status.HELD,
        amount=offer.total_price,
        gateway_reference=gateway_ref or f"MOCK-{job.id}-{timezone.now().timestamp()}"
    )
    
    logger.info(f"ESCROW_CREATED: escrow_id={escrow.id}, job_id={job.id}, amount={offer.total_price}")
    
    return escrow
