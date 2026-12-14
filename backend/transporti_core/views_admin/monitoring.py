"""Fil d'activité et alertes."""
from django.utils import timezone
from datetime import timedelta
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from users.models import User
from users.permissions import RequireRole
from logistics.models import TransportJob
from payments.models import EscrowTransaction
from support.models import Dispute, AuditLog
from trust.models import TrustProfile


class AdminActivityView(APIView):
    """
    GET /api/admin/activity/
    Recent platform activity from AuditLog + computed events.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN', 'MODERATOR')]

    def get(self, request):
        activities = []
        now = timezone.now()

        # Recent jobs created (last 7 days)
        recent_jobs = TransportJob.objects.filter(
            created_at__gte=now - timedelta(days=7)
        ).select_related('owner').order_by('-created_at')[:10]

        for job in recent_jobs:
            owner_name = f"{job.owner.first_name} {job.owner.last_name}".strip() or job.owner.email
            activities.append({
                'id': f"job_{job.id}",
                'type': 'JOB_CREATED',
                'message': f"Nouveau job créé: {job.description[:40] if job.description else f'Job #{job.id}'}",
                'userId': job.owner.id,
                'userName': owner_name,
                'timestamp': job.created_at.isoformat(),
                'severity': 'INFO',
            })

        # Recent disputes
        recent_disputes = Dispute.objects.filter(
            created_at__gte=now - timedelta(days=14)
        ).select_related('opened_by').order_by('-created_at')[:5]

        for dispute in recent_disputes:
            user_name = f"{dispute.opened_by.first_name} {dispute.opened_by.last_name}".strip()
            activities.append({
                'id': f"dispute_{dispute.id}",
                'type': 'DISPUTE_OPENED',
                'message': f"Litige ouvert sur job #{dispute.job_id}: {dispute.get_reason_display()}",
                'userId': dispute.opened_by.id,
                'userName': user_name or dispute.opened_by.email,
                'timestamp': dispute.created_at.isoformat(),
                'severity': 'WARNING',
            })

        # Recent completed jobs
        completed = TransportJob.objects.filter(
            status='COMPLETED',
            updated_at__gte=now - timedelta(days=7)
        ).select_related('owner').order_by('-updated_at')[:5]

        for job in completed:
            activities.append({
                'id': f"completed_{job.id}",
                'type': 'JOB_COMPLETED',
                'message': f"Job terminé: #{job.id}",
                'userId': job.owner.id,
                'userName': f"{job.owner.first_name} {job.owner.last_name}".strip() or job.owner.email,
                'timestamp': job.updated_at.isoformat(),
                'severity': 'INFO',
            })

        # Recent user registrations
        new_users = User.objects.filter(
            date_joined__gte=now - timedelta(days=7)
        ).exclude(role__in=['ADMIN', 'MODERATOR']).order_by('-date_joined')[:5]

        for user in new_users:
            activities.append({
                'id': f"user_{user.id}",
                'type': 'USER_REGISTERED',
                'message': f"Nouvel utilisateur inscrit ({user.get_role_display()})",
                'userId': user.id,
                'userName': f"{user.first_name} {user.last_name}".strip() or user.email,
                'timestamp': user.date_joined.isoformat(),
                'severity': 'INFO',
            })

        # Sort all by timestamp descending
        activities.sort(key=lambda x: x['timestamp'], reverse=True)

        return Response(activities[:20])


class AdminAlertsView(APIView):
    """
    GET /api/admin/alerts/
    Dynamically computed system alerts.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN', 'MODERATOR')]

    def get(self, request):
        alerts = []
        alert_id = 1

        # Stuck escrows (HELD for > 7 days)
        stuck_escrows = EscrowTransaction.objects.filter(
            status='HELD',
            created_at__lt=timezone.now() - timedelta(days=7)
        )
        for escrow in stuck_escrows:
            alerts.append({
                'id': alert_id,
                'type': 'STUCK_ESCROW',
                'title': f"Escrow bloqué depuis {(timezone.now() - escrow.created_at).days} jours",
                'description': f"Job #{escrow.booking_reference_id} - {float(escrow.amount)} TND en attente",
                'severity': 'HIGH',
                'createdAt': escrow.created_at.isoformat(),
                'isRead': False,
            })
            alert_id += 1

        # Active disputes older than 3 days
        old_disputes = Dispute.objects.filter(
            status__in=Dispute.ACTIVE_STATUSES,
            created_at__lt=timezone.now() - timedelta(days=3)
        )
        if old_disputes.count() > 0:
            alerts.append({
                'id': alert_id,
                'type': 'HIGH_DISPUTE_RATE',
                'title': f"{old_disputes.count()} litige(s) non résolu(s) depuis + de 3 jours",
                'description': f"IDs: {', '.join(str(d.id) for d in old_disputes[:5])}",
                'severity': 'MEDIUM',
                'createdAt': timezone.now().isoformat(),
                'isRead': False,
            })
            alert_id += 1

        # Low trust users (TRANSPORTER with score < 40)
        low_trust = TrustProfile.objects.filter(
            trust_score__lt=40,
            user__role='TRANSPORTER',
            user__is_active=True
        ).select_related('user')
        for tp in low_trust:
            alerts.append({
                'id': alert_id,
                'type': 'LOW_TRUST_USER',
                'title': f"Transporteur à risque",
                'description': f"{tp.user.first_name} {tp.user.last_name} - Score: {tp.trust_score}/100",
                'severity': 'MEDIUM',
                'createdAt': tp.updated_at.isoformat() if hasattr(tp, 'updated_at') else timezone.now().isoformat(),
                'isRead': True,
            })
            alert_id += 1

        # Pending verifications
        pending_verifs = TrustProfile.objects.filter(
            verification_status='PENDING'
        ).count()
        if pending_verifs > 0:
            alerts.append({
                'id': alert_id,
                'type': 'SYSTEM_WARNING',
                'title': f"{pending_verifs} vérification(s) en attente",
                'description': "Des transporteurs attendent la validation de leurs documents",
                'severity': 'LOW',
                'createdAt': timezone.now().isoformat(),
                'isRead': False,
            })
            alert_id += 1

        return Response(alerts)
