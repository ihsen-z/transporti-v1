"""Score d'engagement : barème, plafonds du jour, érosion."""
from django.utils import timezone
from django.db.models import Max
from datetime import timedelta, date
from typing import Optional
from decimal import Decimal
from users.models import User
from ..models import UserSession, DailyEngagementScore


# Engagement score weights
ENGAGEMENT_WEIGHTS = {
    'login': 1,
    'job_view': 2,
    'job_create': 5,
    'offer_submit': 6,
    'offer_accepted': 8,
    'payment_completed': 10,
}


# Daily caps to prevent artificial inflation
ENGAGEMENT_DAILY_CAPS = {
    'job_view': 10,      # Max 10 job views/day count toward score
    'job_create': 3,     # Max 3 job creations/day
    'offer_submit': 5,   # Max 5 offers/day
    'login': 5,          # Max 5 logins/day
    'offer_accepted': 10,
    'payment_completed': 10,
}


# Decay: 20% reduction per 7 days of inactivity
DECAY_RATE = Decimal('0.20')


DECAY_INACTIVITY_DAYS = 7


# =============================================================================
# ENGAGEMENT SCORING (WITH CAPS AND DECAY)
# =============================================================================

def _get_action_count_today(user: User, action: str, for_date: date) -> int:
    """Get how many times an action was recorded today (for capping)."""
    try:
        score_obj = DailyEngagementScore.objects.get(user=user, date=for_date)
        field_name = f"{action}_score"
        if hasattr(score_obj, field_name):
            current = getattr(score_obj, field_name)
            weight = ENGAGEMENT_WEIGHTS.get(action, 1)
            return current // weight if weight > 0 else current
        return 0
    except DailyEngagementScore.DoesNotExist:
        return 0


def record_engagement_action(user: User, action: str, for_date: date = None) -> Optional[DailyEngagementScore]:
    """
    Record an engagement action with DAILY CAPS.
    Returns None if action was capped (not recorded).
    """
    if action not in ENGAGEMENT_WEIGHTS:
        raise ValueError(f"Unknown action: {action}")
    
    if not for_date:
        for_date = timezone.localdate()
    
    # Check daily cap
    cap = ENGAGEMENT_DAILY_CAPS.get(action, 999)
    current_count = _get_action_count_today(user, action, for_date)
    
    if current_count >= cap:
        return None  # Capped - don't record
    
    # Get or create daily score
    score_obj, _ = DailyEngagementScore.objects.get_or_create(
        user=user,
        date=for_date
    )
    
    # Update appropriate field
    field_name = f"{action}_score"
    if hasattr(score_obj, field_name):
        current = getattr(score_obj, field_name)
        setattr(score_obj, field_name, current + ENGAGEMENT_WEIGHTS[action])
    
    score_obj.recalculate_total()
    return score_obj


def apply_engagement_decay(user: User) -> int:
    """
    Apply decay to user's engagement score if inactive for 7+ days.
    Returns amount decayed (0 if no decay applied).
    """
    today = timezone.localdate()
    cutoff = today - timedelta(days=DECAY_INACTIVITY_DAYS)
    
    # Check if user has any recent sessions
    has_recent_activity = UserSession.objects.filter(
        user=user,
        started_at__date__gte=cutoff
    ).exists()
    
    if has_recent_activity:
        return 0
    
    # Get most recent engagement score
    recent_score = DailyEngagementScore.objects.filter(
        user=user
    ).order_by('-date').first()
    
    if not recent_score or recent_score.total_score == 0:
        return 0
    
    # Apply 20% decay
    decay_amount = int(recent_score.total_score * float(DECAY_RATE))
    
    if decay_amount > 0:
        # Create today's score with decayed value
        score_obj, created = DailyEngagementScore.objects.get_or_create(
            user=user,
            date=today
        )
        if created:
            decayed_total = max(0, recent_score.total_score - decay_amount)
            score_obj.total_score = decayed_total
            score_obj.save()
    
    return decay_amount


def get_user_engagement_score(user: User, for_date: date = None) -> int:
    """Get user's engagement score for a date."""
    if not for_date:
        for_date = timezone.localdate()
    
    try:
        score = DailyEngagementScore.objects.get(user=user, date=for_date)
        return score.total_score
    except DailyEngagementScore.DoesNotExist:
        return 0


def get_top_engaged_users(for_date: date = None, limit: int = 10, role: Optional[str] = None) -> list:
    """Get top engaged users for a date."""
    if not for_date:
        for_date = timezone.localdate()
    
    qs = DailyEngagementScore.objects.filter(date=for_date)
    if role:
        qs = qs.filter(user__role=role)
    
    return list(qs.select_related('user').order_by('-total_score')[:limit])
