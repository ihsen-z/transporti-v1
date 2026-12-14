"""Liste des utilisateurs."""
from django.db.models import Count, Q
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from users.models import User
from users.permissions import RequireRole
from ..serializers_admin import AdminUserSerializer


class AdminUserListView(APIView):
    """
    GET /api/admin/users/
    All non-admin users with trust/activity info.
    Supports: ?page=1&page_size=20&role=CLIENT&search=ahmed
    Sprint 3 R7: Server-side pagination + R6: search/filter.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN', 'MODERATOR')]

    def get(self, request):
        from django.db.models import Case, When, IntegerField, Subquery, OuterRef
        from django.db.models.functions import Coalesce

        queryset = User.objects.exclude(
            role__in=['ADMIN', 'MODERATOR']
        ).select_related('trust_profile').order_by('-date_joined')

        # Annotate job counts to avoid N+1 queries (X1 fix)
        # CLIENT: count jobs they own; TRANSPORTER: count accepted offers
        queryset = queryset.annotate(
            _jobs_completed_count=Coalesce(
                Case(
                    When(role='CLIENT', then=Count(
                        'jobs',
                        filter=Q(jobs__status='COMPLETED')
                    )),
                    When(role='TRANSPORTER', then=Count(
                        'offers',
                        filter=Q(offers__status='ACCEPTED', offers__job__status='COMPLETED')
                    )),
                    default=0,
                    output_field=IntegerField(),
                ), 0
            ),
            _jobs_active_count=Coalesce(
                Case(
                    When(role='CLIENT', then=Count(
                        'jobs',
                        filter=Q(jobs__status__in=['PUBLISHED', 'MATCHED', 'IN_PROGRESS'])
                    )),
                    When(role='TRANSPORTER', then=Count(
                        'offers',
                        filter=Q(
                            offers__status='ACCEPTED',
                            offers__job__status__in=['PUBLISHED', 'MATCHED', 'IN_PROGRESS']
                        )
                    )),
                    default=0,
                    output_field=IntegerField(),
                ), 0
            )
        )

        # Filter by role
        role = request.query_params.get('role')
        if role and role in ('CLIENT', 'TRANSPORTER'):
            queryset = queryset.filter(role=role)

        # Search by name, email, or ID
        search = request.query_params.get('search', '').strip()
        if search:
            q_filter = (
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search) |
                Q(email__icontains=search)
            )
            if search.isdigit():
                q_filter |= Q(id=int(search))
            queryset = queryset.filter(q_filter)

        total_count = queryset.count()

        # Pagination
        page = max(1, int(request.query_params.get('page', 1)))
        page_size = min(100, max(1, int(request.query_params.get('page_size', 50))))
        start = (page - 1) * page_size
        end = start + page_size

        users = queryset[start:end]
        serializer = AdminUserSerializer(users, many=True)

        import math
        return Response({
            'results': serializer.data,
            'count': total_count,
            'page': page,
            'pageSize': page_size,
            'totalPages': math.ceil(total_count / page_size) if total_count > 0 else 1,
        })
