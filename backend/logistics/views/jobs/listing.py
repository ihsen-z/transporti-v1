"""Listes de demandes : les miennes, celles du transporteur, les publiques."""
from rest_framework import status, generics
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly
from django.utils import timezone
from ...classic_channel import classic_channel_enabled
from ...models import TransportJob
from ...serializers import TransportJobListSerializer, TransporterMissionSerializer
from users.permissions import RequireRole


class JobMyListView(generics.ListAPIView):
    """
    GET /api/jobs/my/
    Client views their own jobs.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]
    serializer_class = TransportJobListSerializer

    def get_queryset(self):
        return TransportJob.objects.filter(
            owner=self.request.user
        ).select_related('owner').prefetch_related('offers').order_by('-created_at')


class TransporterJobListView(generics.ListAPIView):
    """
    GET /api/jobs/transporter/
    Transporter views their assigned missions (jobs with ACCEPTED offers).
    Also includes return trips they created.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]
    serializer_class = TransporterMissionSerializer

    def get_queryset(self):
        user = self.request.user
        # Jobs where transporter has an accepted offer
        assigned = TransportJob.objects.filter(
            offers__transporter=user,
            offers__status='ACCEPTED'
        )
        # Return trips created by this transporter
        return_trips = TransportJob.objects.filter(
            owner=user,
            is_return_trip=True
        )

        # ?type= lets the caller ask for one nature of object instead of the
        # union. Without it, clients had to filter the union themselves — and
        # since the response is paginated at 20, a transporter with many
        # finished missions saw "no active mission" because everything they
        # were looking for sat on page 2. Absent parameter keeps the previous
        # behaviour (both), so existing callers are unaffected.
        requested = self.request.query_params.get('type')
        if requested == 'assigned':
            queryset = assigned
        elif requested == 'owned':
            queryset = return_trips
        else:
            queryset = assigned | return_trips

        return queryset.select_related(
            'owner'
        ).prefetch_related('offers').distinct().order_by('-created_at')


class JobPublicListView(generics.ListAPIView):
    """
    GET /api/jobs/public/
    Browse PUBLISHED jobs. Open to all users (including unauthenticated).
    Filters out expired tasks (scheduled < now).
    Supports query params: job_type, pickup_governorate, dropoff_governorate.
    """
    permission_classes = [IsAuthenticatedOrReadOnly]
    serializer_class = TransportJobListSerializer

    def get_queryset(self):
        queryset = TransportJob.objects.filter(
            status=TransportJob.Status.PUBLISHED,
            scheduled_time__gte=timezone.now()
        ).select_related('owner').prefetch_related('offers').order_by('-created_at')

        # Canal classique fermé : on ne garde que les trajets retour, donc plus
        # aucune demande classique (liste vide, pas d'erreur).
        if not classic_channel_enabled():
            queryset = queryset.filter(is_return_trip=True)

        # VISIBILITY: Transporters should NOT see other transporters' return trips
        # Only CLIENT, ADMIN, and unauthenticated users can see return trip publications
        user = self.request.user
        if user.is_authenticated and hasattr(user, 'role') and user.role == 'TRANSPORTER':
            queryset = queryset.filter(is_return_trip=False)

        # Filter by return trip flag (e.g. ?is_return_trip=true)
        is_return = self.request.query_params.get('is_return_trip')
        if is_return is not None:
            queryset = queryset.filter(is_return_trip=is_return.lower() in ('true', '1'))

        # Apply Filters
        job_type = self.request.query_params.get('job_type')
        if job_type:
            queryset = queryset.filter(job_type=job_type)

        pickup_gov = self.request.query_params.get('pickup_governorate')
        if pickup_gov:
            queryset = queryset.filter(pickup_governorate=pickup_gov)

        dropoff_gov = self.request.query_params.get('dropoff_governorate')
        if dropoff_gov:
            queryset = queryset.filter(dropoff_governorate=dropoff_gov)

        # Full-text search (Phase 3: ?q=keyword)
        # On cherche dans le gouvernorat, jamais dans l'adresse : chercher un nom
        # de rue permettrait de retrouver une adresse masquée (address_privacy).
        search_q = self.request.query_params.get('q', '').strip()
        if search_q:
            try:
                # PostgreSQL full-text search (production)
                from django.contrib.postgres.search import SearchVector, SearchQuery, SearchRank
                search_vector = SearchVector('title', weight='A') + \
                                SearchVector('description', weight='B') + \
                                SearchVector('pickup_governorate', weight='C') + \
                                SearchVector('dropoff_governorate', weight='C')
                search_query = SearchQuery(search_q, config='french')
                queryset = queryset.annotate(
                    search_rank=SearchRank(search_vector, search_query)
                ).filter(search_rank__gte=0.01).order_by('-search_rank', '-created_at')
            except ImportError:
                # Fallback: icontains for SQLite dev
                from django.db.models import Q
                queryset = queryset.filter(
                    Q(title__icontains=search_q) |
                    Q(description__icontains=search_q) |
                    Q(pickup_governorate__icontains=search_q) |
                    Q(dropoff_governorate__icontains=search_q)
                )

        # Price range filters (?min_price=X&max_price=Y)
        min_price = self.request.query_params.get('min_price')
        if min_price:
            try:
                queryset = queryset.filter(budget_max__gte=float(min_price))
            except (ValueError, TypeError):
                pass
        max_price = self.request.query_params.get('max_price')
        if max_price:
            try:
                queryset = queryset.filter(budget_min__lte=float(max_price))
            except (ValueError, TypeError):
                pass

        # Sort options (?sort_by=price_asc|price_desc|newest|closest_date)
        sort_by = self.request.query_params.get('sort_by', '')
        if sort_by == 'price_asc':
            queryset = queryset.order_by('budget_min', '-created_at')
        elif sort_by == 'price_desc':
            queryset = queryset.order_by('-budget_max', '-created_at')
        elif sort_by == 'closest_date':
            queryset = queryset.order_by('scheduled_time', '-created_at')
        # Default: newest first (already set above)

        return queryset
