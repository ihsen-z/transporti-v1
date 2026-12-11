"""Photographie quotidienne des indicateurs de chaque utilisateur."""
from django.utils import timezone
from datetime import timedelta, date
from decimal import Decimal
from users.models import User
from .engagement import get_user_engagement_score
from .revenue import get_transporter_commission_generated
from .segments import get_user_segments
from .trust_score import get_user_trust_score


# =============================================================================
# DATA SNAPSHOT SYSTEM
# =============================================================================

def generate_daily_snapshot(user: User, for_date: date = None) -> 'DailyUserSnapshot':
    """
    Generate a daily snapshot for a single user.
    Idempotent: updates existing snapshot if already exists.
    """
    from ..models import DailyUserSnapshot
    
    if not for_date:
        for_date = timezone.localdate()
    
    # Calculate metrics
    engagement = get_user_engagement_score(user, for_date)
    trust = get_user_trust_score(user)
    segments = get_user_segments(user)
    revenue = get_transporter_commission_generated(user, for_date, for_date) if user.role == 'TRANSPORTER' else Decimal('0')
    
    # Create or update snapshot
    snapshot, created = DailyUserSnapshot.objects.update_or_create(
        user=user,
        date=for_date,
        defaults={
            'engagement_score': engagement,
            'trust_score': trust,
            'segments': segments,
            'revenue_generated': revenue,
        }
    )
    
    return snapshot


def generate_daily_snapshots(for_date: date = None) -> int:
    """
    Generate daily snapshots for ALL active users.
    Run via cron. Idempotent. Returns count of snapshots generated.
    """
    if not for_date:
        for_date = timezone.localdate()
    
    # Only snapshot users active in last 30 days
    cutoff = timezone.now() - timedelta(days=30)
    active_users = User.objects.filter(
        last_seen_at__gte=cutoff
    ).exclude(role__in=['ADMIN', 'MODERATOR'])
    
    count = 0
    for user in active_users:
        generate_daily_snapshot(user, for_date)
        count += 1
    
    return count
