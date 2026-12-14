"""Chiffres du tableau de bord d'administration."""
from django.db.models import Sum, Avg, Q
from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from users.models import User
from users.permissions import RequireRole
from logistics.models import TransportJob, Offer
from payments.models import EscrowTransaction
from support.models import Dispute
from trust.models import TrustProfile


class AdminStatsView(APIView):
    """
    GET /api/admin/stats/
    Dashboard KPIs aggregated from real data.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN', 'MODERATOR')]

    def get(self, request):
        # Users
        total_users = User.objects.exclude(role__in=['ADMIN', 'MODERATOR']).count()
        active_users = User.objects.exclude(role__in=['ADMIN', 'MODERATOR']).filter(
            is_active=True
        ).count()
        total_transporters = User.objects.filter(role='TRANSPORTER').count()

        # Verified transporters
        verified_transporters = TrustProfile.objects.filter(
            verification_status='VERIFIED',
            user__role='TRANSPORTER'
        ).count()

        # Jobs
        active_statuses = ['PUBLISHED', 'MATCHED', 'IN_PROGRESS']
        active_jobs = TransportJob.objects.filter(status__in=active_statuses).count()
        completed_jobs = TransportJob.objects.filter(status='COMPLETED').count()
        pending_jobs = TransportJob.objects.filter(status='DRAFT').count()
        cancelled_jobs = TransportJob.objects.filter(status='CANCELLED').count()

        # Escrow
        escrow_agg = EscrowTransaction.objects.aggregate(
            total=Sum('amount'),
            pending=Sum('amount', filter=Q(status='HELD')),
            blocked=Sum('amount', filter=Q(status='FAILED')),
            released=Sum('amount', filter=Q(status='RELEASED')),
        )
        total_escrow = float(escrow_agg['total'] or 0)
        pending_escrow = float(escrow_agg['pending'] or 0)
        blocked_escrow = float(escrow_agg['blocked'] or 0)
        released_escrow = float(escrow_agg['released'] or 0)

        # Revenue: real commission amounts of accepted offers on completed jobs
        # (decision D2 — no more hardcoded fictitious rate)
        from logistics.models import Offer
        platform_revenue = float(
            Offer.objects.filter(
                status='ACCEPTED', job__status='COMPLETED'
            ).aggregate(total=Sum('commission_amount'))['total'] or 0
        )

        # Disputes
        active_disputes = Dispute.objects.filter(
            status__in=Dispute.ACTIVE_STATUSES
        ).count()

        # Trust
        avg_trust = TrustProfile.objects.aggregate(
            avg=Avg('trust_score')
        )['avg'] or 0

        # ========== KPI stratégiques pivot (vision v1.0 §9-10) ==========
        from django.conf import settings as dj_settings
        from django.utils import timezone as tz

        return_trips = TransportJob.objects.filter(is_return_trip=True)
        trips_published_total = return_trips.count()
        trips_active = return_trips.filter(
            status='PUBLISHED', scheduled_time__gte=tz.now()
        ).count()
        trips_booked = return_trips.filter(
            status__in=['MATCHED', 'IN_PROGRESS', 'COMPLETED']
        ).count()
        # Taux de remplissage (K de liquidité) : réservés / (réservés + expirés/publiés passés)
        trips_closed_or_past = return_trips.exclude(status='PUBLISHED').count() + \
            return_trips.filter(status='PUBLISHED', scheduled_time__lt=tz.now()).count()
        fill_rate = round(trips_booked / trips_closed_or_past * 100, 1) if trips_closed_or_past else None

        # NSM : kilomètres de retour à vide transformés en kilomètres chargés
        # = Σ distance_km des missions issues de trajets retour menées à terme.
        nsm_km = float(
            return_trips.filter(status='COMPLETED').aggregate(
                total=Sum('distance_km')
            )['total'] or 0
        )
        co2_factor = getattr(dj_settings, 'CO2_KG_PER_KM', 0.35)
        co2_saved_kg = round(nsm_km * co2_factor, 1)
        # Revenus additionnels transporteurs (Impact) : net des missions retours payées
        from logistics.models import Offer as OfferModel
        extra_revenue = float(
            OfferModel.objects.filter(
                status='ACCEPTED', job__is_return_trip=True, job__status='COMPLETED'
            ).aggregate(total=Sum('price_net'))['total'] or 0
        )
        # Liquidité corridor A1 (objectif 3 ans) : trajets actifs par paire orientée
        A1 = ['Tunis', 'Sousse', 'Sfax', 'Gabès']
        corridor_a1 = []
        for origin in A1:
            for dest in A1:
                if origin == dest:
                    continue
                n = return_trips.filter(
                    status='PUBLISHED', scheduled_time__gte=tz.now(),
                    pickup_governorate__iexact=origin,
                    dropoff_governorate__iexact=dest,
                ).count()
                if n:
                    corridor_a1.append({'corridor': f'{origin} → {dest}', 'active_trips': n})

        return Response({
            'totalUsers': total_users,
            'activeUsers': active_users,
            'totalTransporters': total_transporters,
            'verifiedTransporters': verified_transporters,
            'activeJobs': active_jobs,
            'completedJobs': completed_jobs,
            'pendingJobs': pending_jobs,
            'cancelledJobs': cancelled_jobs,
            'totalEscrow': total_escrow,
            'pendingEscrow': pending_escrow,
            'blockedEscrow': blocked_escrow,
            'releasedEscrow': released_escrow,
            'platformRevenue': round(platform_revenue, 2),
            'activeDisputes': active_disputes,
            'avgTrustScore': round(float(avg_trust)),
            # Pivot (vision v1.0)
            'pivot': {
                'nsmKmTransformed': round(nsm_km, 1),
                'co2SavedKg': co2_saved_kg,
                'extraTransporterRevenue': round(extra_revenue, 2),
                'tripsPublishedTotal': trips_published_total,
                'tripsActive': trips_active,
                'tripsBooked': trips_booked,
                'fillRatePct': fill_rate,
                'corridorA1': corridor_a1,
            },
        })
