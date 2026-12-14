"""Chiffres du tableau de bord de l'utilisateur."""
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response


class DashboardStatsView(APIView):
    """
    GET /api/auth/dashboard/
    Returns role-aware dashboard stats from real data.
    """
    def get(self, request):
        user = request.user

        if user.role == 'CLIENT':
            from logistics.models import TransportJob, Offer
            jobs = TransportJob.objects.filter(owner=user)
            active_statuses = ['PUBLISHED', 'MATCHED', 'IN_PROGRESS']

            active_jobs = jobs.filter(status__in=active_statuses).count()
            completed_jobs = jobs.filter(status='COMPLETED').count()
            total_offers = Offer.objects.filter(job__owner=user).count()
            pending_offers = Offer.objects.filter(
                job__owner=user, status='PENDING'
            ).count()

            recent_jobs = list(jobs.order_by('-created_at')[:5].values(
                'id', 'job_type', 'status', 'pickup_address',
                # `is_return_trip` : le front construit l'URL canonique du job
                # (/demandes/<id> ou /trajets/<id>) depuis cette ligne, sans
                # avoir a le recharger. Gratuit dans un `.values()`.
                'dropoff_address', 'scheduled_time', 'is_return_trip'
            ))
            # Add offer_count
            for rj in recent_jobs:
                rj['offer_count'] = Offer.objects.filter(job_id=rj['id']).count()

            return Response({
                'role': 'CLIENT',
                'stats': {
                    'active_jobs': active_jobs,
                    'total_offers_received': total_offers,
                    'completed_jobs': completed_jobs,
                    'pending_offers': pending_offers,
                },
                'recent_jobs': recent_jobs,
            })

        elif user.role == 'TRANSPORTER':
            from logistics.models import TransportJob
            # B2 — single source of truth: every figure comes from
            # logistics.stats (formulas in docs/DICTIONNAIRE_KPI.md).
            from logistics.stats import get_transporter_stats
            stats = get_transporter_stats(user)

            assigned_jobs = TransportJob.objects.filter(
                offers__transporter=user,
                offers__status='ACCEPTED'
            ).distinct()
            recent_missions = list(assigned_jobs.order_by('-created_at')[:5].values(
                'id', 'job_type', 'status', 'pickup_address',
                # Voir le bloc CLIENT ci-dessus : sert a construire l'URL
                # canonique du job sans rechargement.
                'dropoff_address', 'scheduled_time', 'is_return_trip'
            ))

            return Response({
                'role': 'TRANSPORTER',
                'stats': {
                    'available_missions': stats['available_missions'],
                    'active_offers': stats['active_offers'],
                    'completed_jobs': stats['completed_missions'],
                    # Gains réellement acquis : escrow libéré (K4) + espèces
                    # encaissées sur les missions livrées (K4 bis). Jamais la
                    # somme de toutes les offres acceptées.
                    'total_earnings': stats['earnings_total'],
                    'earnings_pending': stats['earnings_pending'],
                    'wallet_available': stats['wallet_available'],
                    'verification_status': stats['verification_status'],
                    'average_rating': stats['average_rating'],
                    'completion_rate': stats['completion_rate'],
                    'profile_completion': stats['profile_completion'],
                    # K12 (pivot) — remplissage des trajets retour
                    'return_trips_published': stats['return_trips_published'],
                    'return_trips_filled': stats['return_trips_filled'],
                    'fill_rate': stats['fill_rate'],
                    'km_transformed': stats['km_transformed'],
                },
                'recent_jobs': recent_missions,
            })

        return Response({
            'role': user.role,
            'stats': {},
            'recent_jobs': [],
        })
