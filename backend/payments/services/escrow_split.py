"""Partage d'un séquestre entre client et transporteur (issue d'un litige)."""
import logging
from django.db import transaction
from decimal import Decimal, ROUND_HALF_UP
from ..models import EscrowTransaction, RefundRequest
from logistics.models import TransportJob
from support.models import AuditLog
from .commission import TWO_PLACES
from .refunds import _create_refund_request


# Logger for payment operations
logger = logging.getLogger('payments')


@transaction.atomic
def split_escrow(
    job: TransportJob,
    refund_amount: Decimal,
    reason: str = "",
    admin_user=None,
) -> EscrowTransaction:
    """
    SPLIT dispute outcome — the disputed escrow is shared between both parties.

    Phase-1 design (documented): the escrow is pulled to REFUNDED so the 48h
    auto-release can never later pay the transporter the full amount. Both shares
    are then queued as manual disbursements:
      - client      → refund_amount  (Konnect refund, manual in prod)
      - transporter → escrow.amount − refund_amount  (bank payout, manual)

    Args:
        job: The disputed job.
        refund_amount: Portion returned to the client (0 < x < escrow.amount).
        reason: Audit / back-office reason.
        admin_user: Moderator/admin who ruled the split (for the audit trail).

    Raises:
        ValueError: If no refundable escrow, or refund_amount out of range.
    """
    escrow = EscrowTransaction.objects.select_for_update().filter(
        booking_reference=job,
        status__in=[EscrowTransaction.Status.HELD, EscrowTransaction.Status.INITIATED],
    ).first()
    if not escrow:
        raise ValueError(f"No refundable escrow for job {job.id}")

    refund_amount = Decimal(str(refund_amount)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
    if refund_amount <= 0 or refund_amount >= escrow.amount:
        raise ValueError(
            f"SPLIT refund_amount must be strictly between 0 and {escrow.amount} "
            f"(got {refund_amount})"
        )

    transporter_amount = (escrow.amount - refund_amount).quantize(
        TWO_PLACES, rounding=ROUND_HALF_UP
    )

    old_status = escrow.status
    escrow.status = EscrowTransaction.Status.REFUNDED
    escrow.save()

    # Client share — refunded via gateway/queue.
    client_refund = _create_refund_request(
        escrow=escrow,
        beneficiary=job.owner,
        beneficiary_type=RefundRequest.Beneficiary.CLIENT,
        amount=refund_amount,
        reason=reason or f'Split refund (client share) for job {job.id}',
    )

    # Transporter share — manual payout (never auto-executed via refund gateway).
    transporter_refund = None
    accepted = job.offers.filter(status='ACCEPTED').select_related('transporter').first()
    if accepted:
        transporter_refund = RefundRequest.objects.create(
            beneficiary=accepted.transporter,
            beneficiary_type=RefundRequest.Beneficiary.TRANSPORTER,
            job_id=job.id,
            escrow=escrow,
            amount=transporter_amount,
            gateway_reference=escrow.gateway_reference,
            auto_executed=False,  # bank payout, always manual back-office
            status=RefundRequest.Status.REQUESTED,
            reason=(reason or f'Split payout (transporter share) for job {job.id}')[:255],
        )
        logger.info(
            f"REFUND_REQUEST_CREATED: refund_id={transporter_refund.id}, "
            f"escrow_id={escrow.id}, beneficiary={accepted.transporter.id}/TRANSPORTER, "
            f"amount={transporter_amount}, status=REQUESTED"
        )
    else:
        logger.warning(
            f"SPLIT_NO_TRANSPORTER: job_id={job.id} has no ACCEPTED offer — "
            f"transporter share {transporter_amount} not queued"
        )

    AuditLog.objects.create(
        actor=admin_user,
        action='ESCROW_SPLIT',
        target_entity=f'EscrowTransaction:{escrow.id}',
        changes={
            'old': old_status,
            'new': 'REFUNDED',
            'client_refund_id': client_refund.id,
            'client_amount': str(refund_amount),
            'transporter_refund_id': transporter_refund.id if transporter_refund else None,
            'transporter_amount': str(transporter_amount),
        },
        reason=reason or f'Escrow split for job {job.id}',
    )
    logger.info(
        f"ESCROW_SPLIT: escrow_id={escrow.id}, job_id={job.id}, "
        f"client={refund_amount}, transporter={transporter_amount}"
    )

    return escrow
