"""Présence en ligne et session unique par utilisateur."""
from django.utils import timezone
from django.db.models import Count
from datetime import timedelta
from typing import Optional
from users.models import User
from ..models import UserSession


# =============================================================================
# CONFIGURATION
# =============================================================================

PRESENCE_THROTTLE_SECONDS = 30


SESSION_TIMEOUT_MINUTES = 30


ONLINE_THRESHOLD_SECONDS = 120


# =============================================================================
# PRESENCE UTILITIES (THROTTLED)
# =============================================================================

def update_user_presence(user: User) -> bool:
    """
    Update user's last_seen_at with throttling.
    Only writes if:
    - last_seen_at is NULL, OR
    - now - last_seen_at >= 30 seconds
    
    Returns True if updated, False if throttled.
    """
    now = timezone.now()
    
    # Refresh user to get current last_seen_at (avoid stale data)
    current_last_seen = User.objects.filter(id=user.id).values_list('last_seen_at', flat=True).first()
    
    # Check if update needed
    if current_last_seen is None:
        User.objects.filter(id=user.id).update(last_seen_at=now)
        return True
    
    if now - current_last_seen >= timedelta(seconds=PRESENCE_THROTTLE_SECONDS):
        User.objects.filter(id=user.id).update(last_seen_at=now)
        return True
    
    return False  # Throttled


def is_user_online(user: User) -> bool:
    """Check if user is online (last seen within 120 seconds)."""
    if not user.last_seen_at:
        return False
    return timezone.now() - user.last_seen_at <= timedelta(seconds=ONLINE_THRESHOLD_SECONDS)


def get_online_users_count(role: Optional[str] = None) -> int:
    """Count online users, optionally filtered by role."""
    cutoff = timezone.now() - timedelta(seconds=ONLINE_THRESHOLD_SECONDS)
    qs = User.objects.filter(last_seen_at__gte=cutoff)
    if role:
        qs = qs.filter(role=role)
    return qs.count()


def get_online_users_by_role() -> dict:
    """Get online user count per role."""
    cutoff = timezone.now() - timedelta(seconds=ONLINE_THRESHOLD_SECONDS)
    result = User.objects.filter(
        last_seen_at__gte=cutoff
    ).values('role').annotate(count=Count('id'))
    
    return {item['role']: item['count'] for item in result}


# =============================================================================
# SESSION MANAGEMENT (ONE ACTIVE SESSION PER USER)
# =============================================================================

def get_or_create_session(user: User) -> UserSession:
    """
    Get active session or create new one.
    ENFORCES: One active session per user.
    - Closes ALL previous active sessions before creating new one.
    """
    cutoff = timezone.now() - timedelta(minutes=SESSION_TIMEOUT_MINUTES)
    now = timezone.now()
    
    # Try to get active session
    active_session = UserSession.objects.filter(
        user=user,
        ended_at__isnull=True,
        last_activity_at__gte=cutoff
    ).order_by('-last_activity_at').first()
    
    if active_session:
        # Update activity
        active_session.last_activity_at = now
        active_session.save(update_fields=['last_activity_at'])
        return active_session
    
    # Close ALL open sessions for this user (enforce one-active rule)
    stale_sessions = UserSession.objects.filter(
        user=user,
        ended_at__isnull=True
    )
    for session in stale_sessions:
        session.close_session()
    
    # Create new session
    return UserSession.objects.create(user=user)


def close_all_user_sessions(user: User) -> int:
    """Close all active sessions for a user. Returns count closed."""
    sessions = UserSession.objects.filter(user=user, ended_at__isnull=True)
    count = 0
    for session in sessions:
        session.close_session()
        count += 1
    return count
