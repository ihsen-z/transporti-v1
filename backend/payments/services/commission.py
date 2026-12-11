"""Calcul de la commission : taux, montant, passage du net au total et retour."""
import logging
from django.conf import settings
from decimal import Decimal, ROUND_HALF_UP


# Logger for payment operations
logger = logging.getLogger('payments')


def get_commission_rate(job_type: str, is_return_trip: bool = False) -> Decimal:
    """
    Get commission rate from settings (single source of truth).

    D13 (pivot): missions born from a return trip use the incentive
    RETURN_TRIP rate, whatever their job_type.
    Falls back to DEFAULT rate if job type not found.
    """
    rates = getattr(settings, 'COMMISSION_RATES', {'DEFAULT': 0.12})
    if is_return_trip and 'RETURN_TRIP' in rates:
        return Decimal(str(rates['RETURN_TRIP']))
    rate = rates.get(job_type, rates.get('DEFAULT', 0.12))
    return Decimal(str(rate))


def calculate_commission(job_type: str, total_price: Decimal) -> tuple[Decimal, Decimal]:
    """
    Calculate commission and net amount for a job.
    Uses settings.COMMISSION_RATES as single source of truth.
    
    Args:
        job_type: Type of job (TRANSPORT, MOVING, etc.)
        total_price: Total price of the job
    
    Returns:
        Tuple of (commission_amount, net_amount)
    """
    rate = get_commission_rate(job_type)
    commission = total_price * rate
    net = total_price - commission

    logger.debug(f"Commission calculated: job_type={job_type}, rate={rate}, total={total_price}, commission={commission}, net={net}")

    return commission, net


TWO_PLACES = Decimal('0.01')


def calculate_from_net(job_type: str, price_net: Decimal, is_return_trip: bool = False) -> tuple[Decimal, Decimal]:
    """
    Net-guaranteed model (decision D1): the transporter's input IS the net
    they receive. Commission is added on top; the client pays net + commission.

    Args:
        job_type: Type of job (TRANSPORT, MOVING, etc.)
        price_net: Amount the transporter receives (as entered by them)
        is_return_trip: D13 — applies the incentive RETURN_TRIP rate

    Returns:
        Tuple of (commission_amount, total_price)
    """
    rate = get_commission_rate(job_type, is_return_trip)
    net = Decimal(str(price_net)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
    commission = (net * rate).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
    total = net + commission

    logger.debug(f"Commission from net: job_type={job_type}, rate={rate}, net={net}, commission={commission}, total={total}")

    return commission, total


def derive_net_from_total(job_type: str, total_price: Decimal, is_return_trip: bool = False) -> tuple[Decimal, Decimal]:
    """
    Inverse of the net-guaranteed model, for flows where the CLIENT-facing
    total is the input (counter-offer acceptance, return-trip booking).
    Preserves the invariant commission == net × rate (within rounding).

    Args:
        job_type: Type of job (TRANSPORT, MOVING, etc.)
        total_price: Price the client pays
        is_return_trip: D13 — applies the incentive RETURN_TRIP rate

    Returns:
        Tuple of (commission_amount, price_net)
    """
    rate = get_commission_rate(job_type, is_return_trip)
    total = Decimal(str(total_price)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
    net = (total / (Decimal('1') + rate)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
    commission = total - net

    logger.debug(f"Net derived from total: job_type={job_type}, rate={rate}, total={total}, net={net}, commission={commission}")

    return commission, net
