"""Utilisateurs actifs par jour, semaine et mois ; durées de session."""
from django.utils import timezone
from django.db.models import Avg, Sum
from datetime import timedelta, date
from typing import Optional
from users.models import User
from ..models import UserSession


# =============================================================================
# ANALYTICS METRICS
# =============================================================================

def get_dau(for_date: date = None, role: Optional[str] = None) -> int:
    """Daily Active Users - users with sessions on given date."""
    if not for_date:
        for_date = timezone.localdate()
    
    qs = UserSession.objects.filter(started_at__date=for_date)
    if role:
        qs = qs.filter(user__role=role)
    
    return qs.values('user').distinct().count()


def get_wau(for_date: date = None, role: Optional[str] = None) -> int:
    """Weekly Active Users - users with sessions in last 7 days."""
    if not for_date:
        for_date = timezone.localdate()
    
    start_date = for_date - timedelta(days=6)
    
    qs = UserSession.objects.filter(
        started_at__date__gte=start_date,
        started_at__date__lte=for_date
    )
    if role:
        qs = qs.filter(user__role=role)
    
    return qs.values('user').distinct().count()


def get_mau(for_date: date = None, role: Optional[str] = None) -> int:
    """Monthly Active Users - users with sessions in last 30 days."""
    if not for_date:
        for_date = timezone.localdate()
    
    start_date = for_date - timedelta(days=29)
    
    qs = UserSession.objects.filter(
        started_at__date__gte=start_date,
        started_at__date__lte=for_date
    )
    if role:
        qs = qs.filter(user__role=role)
    
    return qs.values('user').distinct().count()


def get_avg_session_duration(for_date: date = None, role: Optional[str] = None) -> float:
    """Average session duration in seconds for given date."""
    if not for_date:
        for_date = timezone.localdate()
    
    qs = UserSession.objects.filter(
        started_at__date=for_date,
        duration_seconds__isnull=False
    )
    if role:
        qs = qs.filter(user__role=role)
    
    result = qs.aggregate(avg_duration=Avg('duration_seconds'))
    return result['avg_duration'] or 0.0


def get_sessions_per_user(for_date: date = None, role: Optional[str] = None) -> float:
    """Average sessions per user for given date."""
    if not for_date:
        for_date = timezone.localdate()
    
    qs = UserSession.objects.filter(started_at__date=for_date)
    if role:
        qs = qs.filter(user__role=role)
    
    total_sessions = qs.count()
    unique_users = qs.values('user').distinct().count()
    
    if unique_users == 0:
        return 0.0
    return total_sessions / unique_users


def get_total_time_spent(user: User, start_date: date, end_date: date) -> int:
    """Total time spent by user in seconds between dates."""
    result = UserSession.objects.filter(
        user=user,
        started_at__date__gte=start_date,
        started_at__date__lte=end_date,
        duration_seconds__isnull=False
    ).aggregate(total=Sum('duration_seconds'))
    
    return result['total'] or 0
