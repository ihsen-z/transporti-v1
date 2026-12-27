"""Remboursement d'un séquestre au client."""
import logging
from django.db import transaction
from django.utils import timezone
from decimal import Decimal, ROUND_HALF_UP
from ..models import EscrowTransaction, RefundRequest
from ..gateway import get_payment_gateway
from logistics.models import TransportJob
from support.models import AuditLog
from .commission import TWO_PLACES


# Logger for payment operations
logger = logging.getLogger('payments')


def _create_refund_request(
    escrow: EscrowTransaction,
    beneficiary,
    beneficiary_type: str,
    amount: Decimal,
    reason: str,
) -> RefundRequest:
    """
    K1/K2 — attempt the actual gateway refund and record it in the back-office
    queue, so a due refund can never be silently lost.

    The gateway is asked to move the money:
    - SANDBOX returns True  → nothing left to do → row created PAID/auto_executed.
    - KONNECT returns False → manual dashboard processing → row created REQUESTED.

    Returns the created RefundRequest. Does NOT change the escrow status — the
    caller owns that transition (a single escrow can back several refund rows,
    e.g. the two sides of a SPLIT).
    """
    amount = Decimal(str(amount)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)

    # Ask the configured gateway to actually restitute the funds.
    executed = False
    try:
        gateway = get_payment_gateway()
        executed = bool(gateway.refund(escrow.gateway_reference, amount))
    except Exception as e:
        # A gateway hiccup must not lose the refund: fall back to manual queue.
        logger.error(
            f"REFUND_GATEWAY_ERROR: escrow_id={escrow.id}, amount={amount}, error={e}"
        )
        executed = False

    refund = RefundRequest.objects.create(
        beneficiary=beneficiary,
        beneficiary_type=beneficiary_type,
        job_id=escrow.booking_reference_id,
        escrow=escrow,
        amount=amount,
        gateway_reference=escrow.gateway_reference,
        auto_executed=executed,
        status=(RefundRequest.Status.PAID if executed else RefundRequest.Status.REQUESTED),
        processed_at=(timezone.now() if executed else None),
        reason=reason[:255],
    )

    logger.info(
        f"REFUND_REQUEST_CREATED: refund_id={refund.id}, escrow_id={escrow.id}, "
        f"beneficiary={beneficiary.id}/{beneficiary_type}, amount={amount}, "
        f"auto_executed={executed}, status={refund.status}"
    )
    return refund


@transaction.atomic
def refund_escrow(job: TransportJob, reason: str = "") -> 'EscrowTransaction | None':
    """
    Refund the active escrow of a job in full (cancellation / pro-client dispute).

    HELD/INITIATED → REFUNDED. RELEASED is immutable — never refundable here.
    K1: also calls the payment gateway and records a RefundRequest so the money
    is really sent back (or queued for manual back-office in Konnect).

    Returns the refunded escrow, or None if the job has no refundable escrow.
    """
    escrow = EscrowTransaction.objects.select_for_update().filter(
        booking_reference=job,
        status__in=[EscrowTransaction.Status.HELD, EscrowTransaction.Status.INITIATED],
    ).first()
    if not escrow:
        return None

    old_status = escrow.status
    escrow.status = EscrowTransaction.Status.REFUNDED
    escrow.save()

    # K1/K2 — actually move the money (or queue it) and track it.
    refund = _create_refund_request(
        escrow=escrow,
        beneficiary=job.owner,
        beneficiary_type=RefundRequest.Beneficiary.CLIENT,
        amount=escrow.amount,
        reason=reason or f'Full refund for job {job.id}',
    )

    AuditLog.objects.create(
        actor=None,
        action='ESCROW_REFUNDED',
        target_entity=f'EscrowTransaction:{escrow.id}',
        changes={
            'old': old_status,
            'new': 'REFUNDED',
            'refund_request_id': refund.id,
            'refund_status': refund.status,
            'auto_executed': refund.auto_executed,
        },
        reason=reason or f'Escrow refunded for job {job.id}',
    )
    logger.info(f"ESCROW_REFUNDED: escrow_id={escrow.id}, job_id={job.id}, reason={reason}")

    # Notify the client (best effort)
    try:
        from notifications.services import notify_escrow_refunded
        notify_escrow_refunded(escrow)
    except Exception:
        logger.exception('ESCROW_REFUND_NOTIFICATION_FAILED: escrow_id=%s', escrow.id)

    return escrow
