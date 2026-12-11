"""Fiabilité d'un utilisateur : litiges et missions menées à terme."""
from users.models import User
from .segments import is_high_value_transporter, get_user_segments
from .trust_score import get_user_trust_score


# =============================================================================
# TRUST HELPER UTILITIES (READ-ONLY)
# =============================================================================

def get_user_dispute_ratio(user: User) -> dict:
    """
    Calculate dispute ratio for a user (trust metric).
    Returns ratio of disputes filed/received vs completed jobs.
    
    Returns:
        dict with filed_count, received_count, total_jobs, filed_ratio, received_ratio
    """
    from support.models import Dispute
    from logistics.models import Offer
    
    # Disputes filed by this user
    filed_count = Dispute.objects.filter(opened_by=user).count()
    
    # Disputes on jobs where user is transporter
    received_count = Dispute.objects.filter(
        job__offers__transporter=user,
        job__offers__status='ACCEPTED'
    ).exclude(opened_by=user).distinct().count()
    
    # Total jobs (as client or transporter)
    if user.role == 'TRANSPORTER':
        total_jobs = Offer.objects.filter(
            transporter=user,
            status='ACCEPTED'
        ).count()
    else:
        from logistics.models import TransportJob
        total_jobs = TransportJob.objects.filter(owner=user).count()
    
    # Calculate ratios
    filed_ratio = (filed_count / total_jobs) if total_jobs > 0 else 0.0
    received_ratio = (received_count / total_jobs) if total_jobs > 0 else 0.0
    
    return {
        'filed_count': filed_count,
        'received_count': received_count,
        'total_jobs': total_jobs,
        'filed_ratio': round(filed_ratio, 3),
        'received_ratio': round(received_ratio, 3),
    }


def get_user_completion_rate(user: User) -> float:
    """
    Get job completion rate for a transporter.
    Returns percentage (0-100).
    """
    from logistics.models import Offer
    
    if user.role != 'TRANSPORTER':
        return 0.0
    
    accepted_offers = Offer.objects.filter(
        transporter=user,
        status='ACCEPTED'
    ).count()
    
    if accepted_offers == 0:
        return 0.0
    
    completed_jobs = Offer.objects.filter(
        transporter=user,
        status='ACCEPTED',
        job__status='COMPLETED'
    ).count()
    
    return round((completed_jobs / accepted_offers) * 100, 1)


def get_user_trust_metrics(user: User) -> dict:
    """
    Get comprehensive trust metrics for a user.
    Read-only, no scoring changes.
    """
    dispute_data = get_user_dispute_ratio(user)
    
    return {
        'trust_score': get_user_trust_score(user),
        'completion_rate': get_user_completion_rate(user) if user.role == 'TRANSPORTER' else None,
        'dispute_filed_count': dispute_data['filed_count'],
        'dispute_received_count': dispute_data['received_count'],
        'dispute_filed_ratio': dispute_data['filed_ratio'],
        'dispute_received_ratio': dispute_data['received_ratio'],
        'is_high_value_transporter': is_high_value_transporter(user) if user.role == 'TRANSPORTER' else None,
        'segments': get_user_segments(user),
    }
