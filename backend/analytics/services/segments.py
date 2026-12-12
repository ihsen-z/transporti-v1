"""Segments d'utilisateurs et résumé du tableau de bord d'administration."""
from django.utils import timezone
from django.db.models import Count
from datetime import timedelta, date
from users.models import User
from ..models import DailyEngagementScore
from .activity import get_dau, get_wau, get_mau, get_avg_session_duration, get_sessions_per_user
from .engagement import get_user_engagement_score
from .presence import get_online_users_count, get_online_users_by_role


# =============================================================================
# BUSINESS SEGMENTATION FLAGS (ADMIN USE ONLY)
# =============================================================================

def is_power_user(user: User, for_date: date = None) -> bool:
    """
    User is in top 10% engagement score.
    """
    if not for_date:
        for_date = timezone.localdate()
    
    user_score = get_user_engagement_score(user, for_date)
    if user_score == 0:
        return False
    
    # Get 90th percentile threshold
    all_scores = DailyEngagementScore.objects.filter(
        date=for_date,
        total_score__gt=0
    ).values_list('total_score', flat=True)
    
    if not all_scores:
        return False
    
    sorted_scores = sorted(all_scores, reverse=True)
    threshold_index = max(0, int(len(sorted_scores) * 0.1) - 1)
    threshold = sorted_scores[threshold_index]
    
    return user_score >= threshold


def is_at_risk_churn(user: User) -> bool:
    """
    User is at risk of churn if inactive for 7+ days.
    """
    cutoff = timezone.now() - timedelta(days=7)
    
    if user.last_seen_at is None:
        return True
    
    return user.last_seen_at < cutoff


def is_inactive_30d(user: User) -> bool:
    """
    User has not been active in 30 days.
    """
    cutoff = timezone.now() - timedelta(days=30)
    
    if user.last_seen_at is None:
        return True
    
    return user.last_seen_at < cutoff


def is_high_value_transporter(user: User) -> bool:
    """
    Transporter with high acceptance rate and completions.
    Requirements:
    - At least 5 accepted offers
    - At least 80% completion rate (offers accepted vs jobs completed)
    """
    if user.role != 'TRANSPORTER':
        return False
    
    from logistics.models import Offer
    
    accepted_offers = Offer.objects.filter(
        transporter=user,
        status='ACCEPTED'
    ).count()
    
    if accepted_offers < 5:
        return False
    
    # Count completed jobs for this transporter
    completed_jobs = Offer.objects.filter(
        transporter=user,
        status='ACCEPTED',
        job__status='COMPLETED'
    ).count()
    
    completion_rate = completed_jobs / accepted_offers if accepted_offers > 0 else 0
    
    return completion_rate >= 0.8


def get_user_segments(user: User) -> dict:
    """Get all segment flags for a user."""
    return {
        'is_power_user': is_power_user(user),
        'is_at_risk_churn': is_at_risk_churn(user),
        'is_inactive_30d': is_inactive_30d(user),
        'is_high_value_transporter': is_high_value_transporter(user) if user.role == 'TRANSPORTER' else None,
    }


# =============================================================================
# ADMIN DASHBOARD HELPERS
# =============================================================================

def get_analytics_summary(for_date: date = None) -> dict:
    """Get comprehensive analytics summary for admin dashboard."""
    if not for_date:
        for_date = timezone.localdate()
    
    return {
        'date': for_date.isoformat(),
        'presence': {
            'online_now': get_online_users_count(),
            'online_by_role': get_online_users_by_role(),
        },
        'activity': {
            'dau': get_dau(for_date),
            'dau_clients': get_dau(for_date, 'CLIENT'),
            'dau_transporters': get_dau(for_date, 'TRANSPORTER'),
            'wau': get_wau(for_date),
            'mau': get_mau(for_date),
        },
        'sessions': {
            'avg_duration_seconds': round(get_avg_session_duration(for_date), 1),
            'sessions_per_user': round(get_sessions_per_user(for_date), 2),
        },
        'churn_risk': {
            'at_risk_7d': User.objects.filter(
                last_seen_at__lt=timezone.now() - timedelta(days=7)
            ).exclude(last_seen_at__isnull=True).count(),
            'inactive_30d': User.objects.filter(
                last_seen_at__lt=timezone.now() - timedelta(days=30)
            ).exclude(last_seen_at__isnull=True).count(),
        },
    }
