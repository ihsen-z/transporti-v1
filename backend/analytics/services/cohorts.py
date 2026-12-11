"""Cohortes d'inscription et rétention à 7 et 30 jours."""
from django.utils import timezone
from datetime import timedelta, date
from users.models import User
from ..models import UserSession


# =============================================================================
# COHORT & RETENTION HELPERS
# =============================================================================

def get_signup_cohort(week_start: date) -> list:
    """
    Get users who signed up in a specific week.
    Returns list of user IDs.
    """
    week_end = week_start + timedelta(days=6)
    
    users = User.objects.filter(
        date_joined__date__gte=week_start,
        date_joined__date__lte=week_end
    ).exclude(role__in=['ADMIN', 'MODERATOR']).values_list('id', flat=True)
    
    return list(users)


def get_cohort_retention_d7(cohort_week_start: date) -> float:
    """
    Calculate D7 retention for a signup cohort.
    Returns percentage (0-100) of users who returned 7 days after signup.
    """
    cohort_users = get_signup_cohort(cohort_week_start)
    
    if not cohort_users:
        return 0.0
    
    # Check for sessions 7-14 days after signup
    d7_start = cohort_week_start + timedelta(days=7)
    d7_end = cohort_week_start + timedelta(days=13)
    
    retained_users = UserSession.objects.filter(
        user_id__in=cohort_users,
        started_at__date__gte=d7_start,
        started_at__date__lte=d7_end
    ).values('user').distinct().count()
    
    return (retained_users / len(cohort_users)) * 100


def get_cohort_retention_d30(cohort_week_start: date) -> float:
    """
    Calculate D30 retention for a signup cohort.
    Returns percentage (0-100) of users who returned 30 days after signup.
    """
    cohort_users = get_signup_cohort(cohort_week_start)
    
    if not cohort_users:
        return 0.0
    
    # Check for sessions 30-37 days after signup
    d30_start = cohort_week_start + timedelta(days=30)
    d30_end = cohort_week_start + timedelta(days=36)
    
    retained_users = UserSession.objects.filter(
        user_id__in=cohort_users,
        started_at__date__gte=d30_start,
        started_at__date__lte=d30_end
    ).values('user').distinct().count()
    
    return (retained_users / len(cohort_users)) * 100


def get_retention_report(weeks_back: int = 8) -> list:
    """
    Generate retention report for recent cohorts.
    Returns list of cohort data with D7 and D30 retention.
    """
    today = timezone.localdate()
    report = []
    
    for i in range(weeks_back):
        # Get Monday of that week
        week_start = today - timedelta(days=today.weekday()) - timedelta(weeks=i)
        
        cohort_size = len(get_signup_cohort(week_start))
        
        # Only calculate retention if enough time has passed
        days_since = (today - week_start).days
        
        d7 = get_cohort_retention_d7(week_start) if days_since >= 14 else None
        d30 = get_cohort_retention_d30(week_start) if days_since >= 37 else None
        
        report.append({
            'week_start': week_start.isoformat(),
            'cohort_size': cohort_size,
            'retention_d7': round(d7, 1) if d7 is not None else None,
            'retention_d30': round(d30, 1) if d30 is not None else None,
        })
    
    return report
