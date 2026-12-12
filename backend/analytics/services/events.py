"""Journal des événements de litige et de messagerie."""
from users.models import User
import logging


# =============================================================================
# EVENT HOOKS (DISPUTES & MESSAGING)
# =============================================================================



event_logger = logging.getLogger('transporti')


def record_dispute_opened(user: User, dispute_id: int, job_id: int, reason: str) -> None:
    """Record analytics event when a dispute is opened."""
    event_logger.info(
        f"ANALYTICS_EVENT: type=dispute_opened, user_id={user.id}, "
        f"dispute_id={dispute_id}, job_id={job_id}, reason={reason}"
    )


def record_dispute_resolved(dispute_id: int, job_id: int, outcome: str, resolver_id: int) -> None:
    """Record analytics event when a dispute is resolved."""
    event_logger.info(
        f"ANALYTICS_EVENT: type=dispute_resolved, dispute_id={dispute_id}, "
        f"job_id={job_id}, outcome={outcome}, resolver_id={resolver_id}"
    )


def record_message_sent(user: User, job_id: int, is_system: bool = False) -> None:
    """Record analytics event when a message is sent."""
    event_logger.info(
        f"ANALYTICS_EVENT: type=message_sent, user_id={user.id}, "
        f"job_id={job_id}, is_system={is_system}"
    )


def record_anti_bypass_triggered(user: User, job_id: int, pattern: str) -> None:
    """Record analytics event when anti-bypass filter is triggered."""
    event_logger.warning(
        f"ANALYTICS_EVENT: type=anti_bypass_triggered, user_id={user.id}, "
        f"job_id={job_id}, pattern={pattern}"
    )
