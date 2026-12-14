"""Liste et détail des transports."""
import logging
from django.db.models import Q, Prefetch
from rest_framework import generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from users.permissions import RequireRole
from logistics.models import TransportJob, Offer
from payments.models import EscrowTransaction
from support.models import Dispute
from ..serializers_admin import AdminJobSerializer


logger = logging.getLogger('transporti')


class AdminJobListView(generics.ListAPIView):
    """
    GET /api/admin/jobs/
    All jobs with client/transporter details.
    Supports: ?page=1&page_size=25&status=PUBLISHED&search=query
    Prefetches offers to eliminate N+1 queries.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN', 'MODERATOR')]
    serializer_class = AdminJobSerializer

    def get_queryset(self):
        queryset = TransportJob.objects.select_related('owner').prefetch_related(
            Prefetch(
                'offers',
                queryset=Offer.objects.select_related('transporter')
            )
        ).order_by('-created_at')

        # Server-side status filter
        status_filter = self.request.query_params.get('status', '').strip().upper()
        if status_filter and status_filter != 'ALL':
            queryset = queryset.filter(status=status_filter)

        # Server-side search
        search = self.request.query_params.get('search', '').strip()
        if search:
            q_filter = (
                Q(title__icontains=search) |
                Q(pickup_address__icontains=search) |
                Q(dropoff_address__icontains=search) |
                Q(owner__first_name__icontains=search) |
                Q(owner__last_name__icontains=search) |
                Q(owner__email__icontains=search)
            )
            if search.isdigit():
                q_filter |= Q(id=int(search))
            queryset = queryset.filter(q_filter)

        return queryset

    def list(self, request, *args, **kwargs):
        import math
        queryset = self.filter_queryset(self.get_queryset())
        total_count = queryset.count()

        page = max(1, int(request.query_params.get('page', 1)))
        page_size = min(100, max(1, int(request.query_params.get('page_size', 50))))
        start = (page - 1) * page_size
        end = start + page_size

        jobs = queryset[start:end]
        serializer = self.get_serializer(jobs, many=True)

        return Response({
            'results': serializer.data,
            'count': total_count,
            'page': page,
            'pageSize': page_size,
            'totalPages': math.ceil(total_count / page_size) if total_count > 0 else 1,
        })


class AdminJobDetailView(APIView):
    """
    GET /api/admin/jobs/<id>/
    Detailed view of a single job for admin panel.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN', 'MODERATOR')]

    def get(self, request, pk):
        from logistics.serializers import TransportJobDetailSerializer, OfferDetailSerializer

        job = TransportJob.objects.select_related('owner').prefetch_related(
            Prefetch('offers', queryset=Offer.objects.select_related('transporter').order_by('-created_at'))
        ).filter(pk=pk).first()

        if not job:
            return Response({'error': 'Job not found'}, status=404)

        # Base job data
        job_data = AdminJobSerializer(job).data

        # All offers
        offers = [
            {
                'id': o.id,
                'transporter': f"{o.transporter.first_name} {o.transporter.last_name}".strip() or o.transporter.email,
                'transporterEmail': o.transporter.email,
                'totalPrice': float(o.total_price),
                'priceNet': float(o.price_net) if o.price_net else None,
                'commission': float(o.commission_amount) if o.commission_amount else None,
                'status': o.status,
                'message': o.message or '',
                'createdAt': o.created_at.isoformat(),
            }
            for o in job.offers.all()
        ]

        # Escrow info
        escrow_data = None
        try:
            from payments.models import EscrowTransaction
            escrow = EscrowTransaction.objects.filter(booking_reference=job).first()
            if escrow:
                escrow_data = {
                    'id': escrow.id,
                    'amount': float(escrow.amount),
                    'status': escrow.status,
                    'createdAt': escrow.created_at.isoformat(),
                }
        except Exception as e:
            logger.warning(f"AdminJobDetail: Failed to load escrow for job {pk}: {e}")

        # Conversation info
        conversation_data = None
        try:
            from messaging.models import Conversation, Message
            conv = Conversation.objects.filter(job=job).first()
            if conv:
                msg_count = Message.objects.filter(conversation=conv).count()
                conversation_data = {
                    'id': conv.id,
                    'isLocked': conv.is_locked,
                    'messageCount': msg_count,
                }
        except Exception as e:
            logger.warning(f"AdminJobDetail: Failed to load conversation for job {pk}: {e}")

        # Disputes
        disputes_data = []
        try:
            for d in Dispute.objects.filter(job=job).order_by('-created_at'):
                disputes_data.append({
                    'id': d.id,
                    'reason': d.get_reason_display() if hasattr(d, 'get_reason_display') else d.reason,
                    'status': d.status,
                    'openedBy': d.opened_by.email,
                    'createdAt': d.created_at.isoformat(),
                })
        except Exception as e:
            logger.warning(f"AdminJobDetail: Failed to load disputes for job {pk}: {e}")

        return Response({
            **job_data,
            'offers': offers,
            'escrow': escrow_data,
            'conversation': conversation_data,
            'disputes': disputes_data,
        })
