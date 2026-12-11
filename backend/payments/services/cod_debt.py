"""Dette de commission née d'une livraison payée en espèces."""
import logging
from django.db import transaction
from django.conf import settings
from django.utils import timezone
from typing import Optional
from ..models import CommissionLedger
from logistics.models import TransportJob, Offer
from support.models import AuditLog
from .commission import calculate_commission


# Logger for payment operations
logger = logging.getLogger('payments')


@transaction.atomic
def _cod_trust_anomaly(job: TransportJob, transporter) -> Optional[str]:
    """
    Raison pour laquelle ce transporteur n'aurait PAS dû encaisser en espèces,
    ou None s'il en avait le droit (vérifié, score suffisant, ou dérogation).

    Cette vérification servait autrefois à REFUSER la dette : la course était
    livrée, l'argent encaissé, et aucune commission n'était inscrite (l'erreur
    était avalée dans JobCompleteView). Elle ne sert plus qu'à signaler.
    """
    from trust.models import TrustProfile, VerificationStatus
    from trust.services_admin import has_active_override
    from django.conf import settings

    if has_active_override(transporter, 'COD'):
        return None

    COD_MIN_TRUST_SCORE = getattr(settings, 'COD_MIN_TRUST_SCORE', 50)
    try:
        trust_profile = TrustProfile.objects.get(user=transporter)
    except TrustProfile.DoesNotExist:
        return 'no_trust_profile'

    if trust_profile.verification_status != VerificationStatus.VERIFIED:
        return f'not_verified (status={trust_profile.verification_status})'
    if trust_profile.trust_score < COD_MIN_TRUST_SCORE:
        return f'low_score (score={trust_profile.trust_score}, required={COD_MIN_TRUST_SCORE})'
    return None


def create_commission_debt_on_cod(job: TransportJob, offer: Offer) -> CommissionLedger:
    """
    Creates commission debt entry when COD job is completed.
    Transporter owes platform the commission amount.

    La dette est TOUJOURS inscrite : à la livraison, l'argent est déjà dans la
    poche du transporteur. Un transporteur qui n'aurait pas dû encaisser en
    espèces (non vérifié, score insuffisant) est signalé par un AuditLog
    COD_DEBT_TRUST_ANOMALY, pour suivi par le back-office.

    Args:
        job: The completed COD job
        offer: The accepted offer

    Returns:
        CommissionLedger entry (unsettled)

    Raises:
        ValueError: If a ledger entry already exists for this job
    """
    transporter = offer.transporter
    anomalie = _cod_trust_anomaly(job, transporter)

    # Validation
    if CommissionLedger.objects.filter(job_reference=job).exists():
        logger.warning(f"Commission debt creation rejected: duplicate for job {job.id}")
        raise ValueError(f"Commission ledger already exists for job {job.id}")
    
    # Validate commission amount matches expected
    expected_commission, _ = calculate_commission(job.job_type, offer.total_price)
    if offer.commission_amount != expected_commission:
        logger.error(f"Commission mismatch detected: job={job.id}, expected={expected_commission}, actual={offer.commission_amount}")
    
    # Create debt entry
    ledger = CommissionLedger.objects.create(
        transporter=transporter,
        job_reference=job,
        amount=offer.commission_amount,
        is_settled=False
    )
    
    # Create audit log
    AuditLog.objects.create(
        actor=None,  # System action
        action='COMMISSION_DEBT_CREATED',
        target_entity=f'CommissionLedger:{ledger.id}',
        changes={'amount': str(offer.commission_amount), 'transporter': transporter.id},
        reason=f'COD job {job.id} completed'
    )
    
    logger.info(f"COMMISSION_DEBT_CREATED: ledger_id={ledger.id}, job_id={job.id}, transporter_id={transporter.id}, amount={offer.commission_amount}")

    if anomalie:
        # La dette est inscrite quand même ; l'anomalie part au back-office.
        AuditLog.objects.create(
            actor=None,
            action='COD_DEBT_TRUST_ANOMALY',
            target_entity=f'CommissionLedger:{ledger.id}',
            changes={'transporter': transporter.id, 'job': job.id},
            reason=f'Course payée en espèces par un transporteur non éligible : {anomalie}',
        )
        logger.error(
            'COD_DEBT_TRUST_ANOMALY: ledger_id=%s job_id=%s transporter_id=%s reason=%s',
            ledger.id, job.id, transporter.id, anomalie,
        )
    
    return ledger


@transaction.atomic
def settle_commission_debt(ledger_id: int, admin_user, reason: str) -> CommissionLedger:
    """
    Admin-only: Marks commission debt as settled.
    
    Args:
        ledger_id: CommissionLedger ID
        admin_user: Admin performing the action
        reason: Audit reason (required)
    
    Returns:
        Updated CommissionLedger (settled)
    
    Raises:
        ValueError: If already settled or not found
    """
    # Get ledger entry
    try:
        ledger = CommissionLedger.objects.select_for_update().get(id=ledger_id)
    except CommissionLedger.DoesNotExist:
        logger.error(f"Commission settlement failed: ledger {ledger_id} not found")
        raise ValueError(f"Commission ledger {ledger_id} not found")
    
    # Validate
    if ledger.is_settled:
        logger.warning(f"Commission settlement rejected: ledger {ledger_id} already settled")
        raise ValueError(f"Commission ledger {ledger_id} already settled")
    
    if not reason or len(reason.strip()) < 10:
        logger.warning(f"Commission settlement rejected: insufficient reason")
        raise ValueError("Audit reason required (min 10 characters)")
    
    # Settle
    ledger.is_settled = True
    ledger.settled_at = timezone.now()
    ledger.save()
    
    # Create audit log
    AuditLog.objects.create(
        actor=admin_user,
        action='COMMISSION_DEBT_SETTLED',
        target_entity=f'CommissionLedger:{ledger.id}',
        changes={'old': 'unsettled', 'new': 'settled'},
        reason=reason
    )
    
    logger.info(f"COMMISSION_DEBT_SETTLED: ledger_id={ledger.id}, admin_id={admin_user.id}, amount={ledger.amount}")
    
    return ledger
