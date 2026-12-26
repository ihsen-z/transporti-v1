"""Détail d'une demande et journal de ses événements."""
import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from django.shortcuts import get_object_or_404
from ...models import TransportJob, Offer, JobPosition
from ...position import parse_coordinates
from ...position_sharing import record_position
from ...participants import get_job_client, is_job_participant
from ...serializers import TransportJobDetailSerializer
from users.permissions import RequireRole


logger = logging.getLogger('transporti')


class JobDetailView(APIView):
    """
    GET /api/jobs/{id}/
    Client views their own job details.
    Transporter views PUBLISHED jobs or jobs they have offers on.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT', 'TRANSPORTER')]

    def get(self, request, job_id):
        job = get_object_or_404(TransportJob.objects.select_related('owner'), id=job_id)

        # Client: must own the job, OR be the client engaged on this job (return
        # trip whose request was accepted — there the owner is the transporter),
        # OR the job is still PUBLISHED and therefore browsable.
        # Without the middle branch, a client lost access to their own mission
        # the moment it was accepted (job leaves PUBLISHED for MATCHED), which
        # made tracking, the delivery PIN and completion unreachable.
        if request.user.role == 'CLIENT':
            if (
                job.owner != request.user
                and not is_job_participant(request.user, job)
                and job.status != TransportJob.Status.PUBLISHED
            ):
                return Response(
                    {'error': 'You do not own this job.'},
                    status=status.HTTP_403_FORBIDDEN
                )
        # Transporter: can view PUBLISHED jobs, or jobs they have offers on
        elif request.user.role == 'TRANSPORTER':
            has_offer = Offer.objects.filter(job=job, transporter=request.user).exists()
            if job.status != TransportJob.Status.PUBLISHED and not has_offer:
                return Response(
                    {'error': 'Job not available.'},
                    status=status.HTTP_404_NOT_FOUND
                )

        # P1-05: Increment view count for non-owners (atomic, no race condition)
        if job.owner != request.user:
            from django.db.models import F
            TransportJob.objects.filter(id=job_id).update(view_count=F('view_count') + 1)

        # Contact details are shown to the two parties actually engaged in the
        # transaction, not just the owner: on a return trip the owner is the
        # transporter, so the previous rule hid the transporter's contact from
        # the very client who has to receive the delivery.
        serializer = TransportJobDetailSerializer(
            job,
            context={
                'request': request,
                'show_contact': is_job_participant(request.user, job),
            }
        )
        return Response(serializer.data)


class JobEventsView(APIView):
    """
    POST /api/jobs/{id}/events/
    Body: { "event": "ARRIVED_PICKUP" | "LOADED" }
    Sprint 6 (D2'/D6) — assigned transporter logs mission milestones.
    DELIVERED goes through /complete/ (POD required), never here.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    ALLOWED = ['ARRIVED_PICKUP', 'LOADED']
    SEQUENCE = {'ARRIVED_PICKUP': None, 'LOADED': 'ARRIVED_PICKUP'}

    def post(self, request, job_id):
        from ...models import JobEvent
        job = get_object_or_404(TransportJob, id=job_id)

        offer = job.offers.filter(status=Offer.Status.ACCEPTED, transporter=request.user).first()
        if not offer:
            return Response({'error': 'Vous n\'êtes pas assigné à cette mission.'}, status=status.HTTP_403_FORBIDDEN)
        if job.status != TransportJob.Status.IN_PROGRESS:
            return Response({'error': 'La mission n\'est pas en cours.'}, status=status.HTTP_400_BAD_REQUEST)

        event = str(request.data.get('event', '')).upper()
        if event not in self.ALLOWED:
            return Response(
                {'error': f'Événement invalide. Valeurs possibles : {", ".join(self.ALLOWED)}.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if job.events.filter(event=event).exists():
            return Response({'error': 'Cette étape a déjà été enregistrée.'}, status=status.HTTP_400_BAD_REQUEST)
        required = self.SEQUENCE.get(event)
        if required and not job.events.filter(event=required).exists():
            return Response(
                {'error': 'Enregistrez d\'abord l\'étape précédente (arrivée au chargement).'},
                status=status.HTTP_400_BAD_REQUEST
            )

        job_event = JobEvent.objects.create(job=job, event=event, actor=request.user)

        # Le transporteur a l'application en main : on relève sa position au
        # passage (facultative, et réduite à un résumé flou par le serveur).
        coords = parse_coordinates(request.data.get('lat'), request.data.get('lng'))
        if coords is not None:
            try:
                record_position(job, request.user, *coords,
                                source=JobPosition.Source.MILESTONE)
            except Exception:
                # un jalon ne doit jamais échouer à cause de la position
                logger.exception('MILESTONE_POSITION_FAILED: job_id=%s', job.id)

        # Tell the client where their goods are (best effort)
        try:
            from notifications.services import notify
            labels = {
                'ARRIVED_PICKUP': 'Le transporteur est arrivé au point de chargement.',
                'LOADED': 'Vos biens sont chargés — le transporteur est en route.',
            }
            # Le vrai client : sur un trajet retour, job.owner est le transporteur.
            client = get_job_client(job)
            if client is None:
                raise ValueError('mission sans client engagé')
            notify(
                user=client, notification_type='JOB_STARTED',
                title='Suivi de votre mission',
                message=labels[event],
                metadata={'job_id': job.id, 'event': event, 'i18n': f'TRACKING_{event}'},
            )
        except Exception:
            logger.exception('MILESTONE_NOTIFICATION_FAILED: job_id=%s', job.id)

        return Response({
            'message': 'Étape enregistrée.',
            'event': {'event': job_event.event, 'created_at': job_event.created_at.isoformat()},
        }, status=status.HTTP_201_CREATED)
