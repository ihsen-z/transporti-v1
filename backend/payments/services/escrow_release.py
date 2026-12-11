"""Libération du séquestre à la fin de la mission."""
import logging
from django.db import transaction
from django.conf import settings
from django.utils import timezone
from datetime import timedelta
from ..models import EscrowTransaction
from logistics.models import TransportJob
from support.models import AuditLog


# Logger for payment operations
logger = logging.getLogger('payments')


@transaction.atomic
def release_escrow_on_completion(
    job: TransportJob, 
    admin_user=None, 
    reason: str = "Job completed successfully"
) -> EscrowTransaction:
    """
    Releases escrow to transporter.
    Can be triggered by:
    - Client confirmation
    - Auto-release after 48h
    - Admin override
    
    Args:
        job: The completed job
        admin_user: Admin user if manual release (optional)
        reason: Audit reason
    
    Returns:
        Updated EscrowTransaction in RELEASED status
    
    Raises:
        ValueError: If escrow not found, already released, or blocked by dispute
    """
    # Get escrow
    try:
        escrow = EscrowTransaction.objects.select_for_update().get(booking_reference=job)
    except EscrowTransaction.DoesNotExist:
        logger.error(f"Escrow release failed: no escrow for job {job.id}")
        raise ValueError(f"No escrow found for job {job.id}")
    
    # Validate state
    if escrow.status == EscrowTransaction.Status.RELEASED:
        logger.warning(f"Escrow release rejected: escrow {escrow.id} already released")
        raise ValueError(f"Escrow {escrow.id} already released")
    
    if escrow.status != EscrowTransaction.Status.HELD:
        logger.warning(f"Escrow release rejected: escrow {escrow.id} in invalid status {escrow.status}")
        raise ValueError(f"Cannot release escrow in status: {escrow.status}")
    
    # Check for active disputes - HARD BLOCK on escrow release
    active_dispute = job.disputes.filter(status__in=['OPEN', 'INVESTIGATING']).first()
    if active_dispute:
        logger.error(
            f"ESCROW_BLOCKED_DUE_TO_DISPUTE: escrow_id={escrow.id}, job_id={job.id}, "
            f"dispute_id={active_dispute.id}, dispute_status={active_dispute.status}"
        )
        raise ValueError(
            f"Escrow release BLOCKED: Job {job.id} has active dispute #{active_dispute.id} "
            f"(status: {active_dispute.status}). Resolve dispute before releasing escrow."
        )
    
    # Release escrow
    escrow.status = EscrowTransaction.Status.RELEASED
    escrow.save()
    
    # Create audit log
    AuditLog.objects.create(
        actor=admin_user,
        action='ESCROW_RELEASED',
        target_entity=f'EscrowTransaction:{escrow.id}',
        changes={'old': 'HELD', 'new': 'RELEASED'},
        reason=reason
    )
    
    logger.info(f"ESCROW_RELEASED: escrow_id={escrow.id}, job_id={job.id}, by={'admin:'+str(admin_user.id) if admin_user else 'system'}")
    
    return escrow


def get_escrow_eligible_for_auto_release(hours: int | None = None) -> list[EscrowTransaction]:
    """
    Finds escrow transactions eligible for auto-release:
    - Status = HELD
    - Job status = COMPLETED
    - Created > `hours` ago (defaults to settings.ESCROW_AUTO_RELEASE_HOURS,
      48h per decision L2 — the management command used to hardcode 72h)

    KNOWN LIMITATION, deliberately left as-is: the timer is measured from the
    escrow's creation (i.e. the payment), not from the delivery. A mission paid
    on Monday and delivered on Friday is therefore releasable the moment it is
    completed, leaving the client no window to dispute. Changing the basis to
    the completion timestamp is a financial-policy decision (and would flip the
    seven tests in payments/tests.py that age `created_at`), so it must be
    decided rather than silently patched.
    - No active dispute (OPEN/INVESTIGATING)
    - L2: no dispute resolved in a way that does NOT explicitly release funds.

    L2 (chantier financier): a dispute ruled in favour of the client
    (REFUND_CLIENT / SPLIT) — or resolved with a note only (NONE) — must NOT let
    the 48h timer pay the transporter. Only an explicit RELEASE_TRANSPORTER
    outcome (or a REJECTED dispute, i.e. the client's claim was dismissed) keeps
    the job auto-releasable.

    Returns:
        List of EscrowTransaction objects
    """
    from support.models import Dispute

    if hours is None:
        hours = getattr(settings, 'ESCROW_AUTO_RELEASE_HOURS', 48)
    cutoff_time = timezone.now() - timedelta(hours=hours)

    # Resolved dispute outcomes that still block auto-release: anything that is
    # not an explicit release to the transporter.
    blocking_resolved_outcomes = [
        Dispute.ResolutionOutcome.REFUND_CLIENT,
        Dispute.ResolutionOutcome.SPLIT,
        Dispute.ResolutionOutcome.NONE,
    ]

    eligible = EscrowTransaction.objects.filter(
        status=EscrowTransaction.Status.HELD,
        created_at__lt=cutoff_time,
        booking_reference__status=TransportJob.Status.COMPLETED
    ).exclude(
        booking_reference__disputes__status__in=['OPEN', 'INVESTIGATING']
    ).exclude(
        booking_reference__disputes__status=Dispute.Status.RESOLVED,
        booking_reference__disputes__resolution_outcome__in=blocking_resolved_outcomes,
    ).distinct()

    logger.debug(f"Found {eligible.count()} escrow entries eligible for auto-release")

    return list(eligible)
