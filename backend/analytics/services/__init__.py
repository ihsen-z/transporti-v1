"""
Services d'analytics, rangés par sujet.

Règles tenues par ce paquet :
- la présence n'est écrite qu'une fois toutes les 30 secondes ;
- une seule session ouverte par utilisateur ;
- les actions d'engagement sont plafonnées par jour ;
- le score s'érode après une semaine d'inactivité ;
- toutes les dates sont dans le fuseau du projet.

Le reste du code importe depuis `analytics.services` : cette adresse ne bouge pas.
"""
from .presence import (
    PRESENCE_THROTTLE_SECONDS,
    SESSION_TIMEOUT_MINUTES,
    ONLINE_THRESHOLD_SECONDS,
    update_user_presence,
    is_user_online,
    get_online_users_count,
    get_online_users_by_role,
    get_or_create_session,
    close_all_user_sessions,
)
from .activity import (
    get_dau,
    get_wau,
    get_mau,
    get_avg_session_duration,
    get_sessions_per_user,
    get_total_time_spent,
)
from .engagement import (
    ENGAGEMENT_WEIGHTS,
    ENGAGEMENT_DAILY_CAPS,
    DECAY_RATE,
    DECAY_INACTIVITY_DAYS,
    record_engagement_action,
    apply_engagement_decay,
    get_user_engagement_score,
    get_top_engaged_users,
)
from .segments import (
    is_power_user,
    is_at_risk_churn,
    is_inactive_30d,
    is_high_value_transporter,
    get_user_segments,
    get_analytics_summary,
)
from .trust_score import (
    trust_score_components,
    get_user_trust_score,
)
from .revenue import (
    get_transporter_commission_generated,
    get_avg_revenue_per_transporter,
    get_monthly_revenue_contribution,
    get_platform_revenue_summary,
)
from .snapshots import (
    generate_daily_snapshot,
    generate_daily_snapshots,
)
from .cohorts import (
    get_signup_cohort,
    get_cohort_retention_d7,
    get_cohort_retention_d30,
    get_retention_report,
)
from .events import (
    event_logger,
    record_dispute_opened,
    record_dispute_resolved,
    record_message_sent,
    record_anti_bypass_triggered,
)
from .reliability import (
    get_user_dispute_ratio,
    get_user_completion_rate,
    get_user_trust_metrics,
)

__all__ = [
    'PRESENCE_THROTTLE_SECONDS',
    'SESSION_TIMEOUT_MINUTES',
    'ONLINE_THRESHOLD_SECONDS',
    'update_user_presence',
    'is_user_online',
    'get_online_users_count',
    'get_online_users_by_role',
    'get_or_create_session',
    'close_all_user_sessions',
    'get_dau',
    'get_wau',
    'get_mau',
    'get_avg_session_duration',
    'get_sessions_per_user',
    'get_total_time_spent',
    'ENGAGEMENT_WEIGHTS',
    'ENGAGEMENT_DAILY_CAPS',
    'DECAY_RATE',
    'DECAY_INACTIVITY_DAYS',
    'record_engagement_action',
    'apply_engagement_decay',
    'get_user_engagement_score',
    'get_top_engaged_users',
    'is_power_user',
    'is_at_risk_churn',
    'is_inactive_30d',
    'is_high_value_transporter',
    'get_user_segments',
    'get_analytics_summary',
    'trust_score_components',
    'get_user_trust_score',
    'get_transporter_commission_generated',
    'get_avg_revenue_per_transporter',
    'get_monthly_revenue_contribution',
    'get_platform_revenue_summary',
    'generate_daily_snapshot',
    'generate_daily_snapshots',
    'get_signup_cohort',
    'get_cohort_retention_d7',
    'get_cohort_retention_d30',
    'get_retention_report',
    'event_logger',
    'record_dispute_opened',
    'record_dispute_resolved',
    'record_message_sent',
    'record_anti_bypass_triggered',
    'get_user_dispute_ratio',
    'get_user_completion_rate',
    'get_user_trust_metrics',
]
