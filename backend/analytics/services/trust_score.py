"""Score de confiance d'un utilisateur, de 0 à 100."""
from django.utils import timezone
from django.db.models import Sum, Q
from datetime import timedelta
from users.models import User
from ..models import DailyEngagementScore


# =============================================================================
# TRUST & RELIABILITY SCORING (0-100)
# =============================================================================

"""
TrustScore Formula:
    completion_rate × 30     (Job completions / accepted offers)
  + dispute_penalty × 20     ((1 - dispute_ratio) × 20)
  + payment_reliability × 25 (Settled commissions / total commissions)
  + engagement_factor × 15   (Normalized engagement score 0-1)
  + recency_bonus × 10       (Active in last 7 days = 1.0, else decay)
  = Total (0-100)
"""


def trust_score_components(user: User) -> list[dict]:
    """
    Les CINQ composantes du score de confiance, chacune avec son plafond.

    T5.3. Le score seul ne dit pas quoi corriger : un transporteur a 62/100
    ignore ce qui le retient. Cette fonction expose la decomposition, et
    `get_user_trust_score` en est desormais la SOMME — les deux ne peuvent
    donc plus diverger, ce qu'un test verifie.

    NOTE PRODUIT, a lire avant d'afficher ces chiffres : deux composantes sur
    cinq — `engagement` (25 pts cumules avec `recency`) — mesurent l'USAGE DE
    L'APPLICATION, pas la qualite du service rendu. Les presenter comme des
    leviers revient a dire « connecte-toi plus souvent pour paraitre plus
    fiable ». C'est signale dans le plan ; en attendant un arbitrage, elles
    sont renvoyees mais marquees `is_service_quality: False`, pour que
    l'interface puisse choisir de ne pas les mettre en avant.
    """
    from logistics.models import Offer
    from payments.models import CommissionLedger
    from support.models import Dispute
    
    # 1. Completion Rate (30 pts max)
    accepted_offers = Offer.objects.filter(transporter=user, status='ACCEPTED').count()
    completed_jobs = Offer.objects.filter(
        transporter=user, status='ACCEPTED', job__status='COMPLETED'
    ).count()
    
    if accepted_offers > 0:
        completion_rate = completed_jobs / accepted_offers
    else:
        completion_rate = 0.5  # Neutral for new users
    
    completion_score = completion_rate * 30
    
    # 2. Dispute Penalty (20 pts max)
    total_jobs = Offer.objects.filter(transporter=user, status='ACCEPTED').count()
    dispute_count = Dispute.objects.filter(
        Q(job__offers__transporter=user, job__offers__status='ACCEPTED')
    ).distinct().count()
    
    if total_jobs > 0:
        dispute_ratio = dispute_count / total_jobs
    else:
        dispute_ratio = 0
    
    dispute_score = (1 - dispute_ratio) * 20
    
    # 3. Payment Reliability (25 pts max) - for transporters
    if user.role == 'TRANSPORTER':
        total_commissions = CommissionLedger.objects.filter(transporter=user).count()
        settled_commissions = CommissionLedger.objects.filter(
            transporter=user, is_settled=True
        ).count()
        
        if total_commissions > 0:
            payment_reliability = settled_commissions / total_commissions
        else:
            payment_reliability = 1.0  # No debt = reliable
    else:
        payment_reliability = 1.0  # Clients don't have commission debt
    
    payment_score = payment_reliability * 25
    
    # 4. Engagement Factor (15 pts max)
    recent_engagement = DailyEngagementScore.objects.filter(
        user=user,
        date__gte=timezone.localdate() - timedelta(days=7)
    ).aggregate(total=Sum('total_score'))['total'] or 0
    
    # Normalize: assume 100 pts/week is "good"
    engagement_factor = min(1.0, recent_engagement / 100)
    engagement_score = engagement_factor * 15
    
    # 5. Recency Bonus (10 pts max)
    if user.last_seen_at:
        days_inactive = (timezone.now() - user.last_seen_at).days
        if days_inactive <= 7:
            recency_factor = 1.0
        elif days_inactive <= 30:
            recency_factor = 0.5
        else:
            recency_factor = 0.2
    else:
        recency_factor = 0.1
    
    recency_score = recency_factor * 10
    
    return [
        {
            'key': 'completion',
            'earned': round(completion_score, 1),
            'max': 30,
            'is_service_quality': True,
        },
        {
            'key': 'disputes',
            'earned': round(dispute_score, 1),
            'max': 20,
            'is_service_quality': True,
        },
        {
            'key': 'payment',
            'earned': round(payment_score, 1),
            'max': 25,
            'is_service_quality': True,
        },
        # Mesure l'usage de l'application, pas le service rendu.
        {
            'key': 'engagement',
            'earned': round(engagement_score, 1),
            'max': 15,
            'is_service_quality': False,
        },
        {
            'key': 'recency',
            'earned': round(recency_score, 1),
            'max': 10,
            'is_service_quality': False,
        },
    ]


def get_user_trust_score(user: User) -> int:
    """
    Calculate trust score (0-100) for a user.
    Higher score = more reliable partner.

    SOMME de `trust_score_components` : le detail affiche a l'utilisateur et le
    chiffre affiche partout ailleurs viennent du meme calcul, et ne peuvent
    pas diverger.
    """
    total = sum(c['earned'] for c in trust_score_components(user))
    return min(100, max(0, int(total)))
