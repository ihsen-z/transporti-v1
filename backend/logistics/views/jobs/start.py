"""Confirmation du départ d'une mission."""
import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from django.shortcuts import get_object_or_404
from ...models import TransportJob, Offer
from ...participants import get_job_client
from ...serializers import TransportJobDetailSerializer
from users.permissions import RequireRole


logger = logging.getLogger('transporti')


class JobConfirmStartView(APIView):
    """
    POST /api/jobs/{id}/confirm-start/
    D3 (escrow strict) — COD path: the assigned transporter explicitly accepts
    the cash-on-delivery terms, which moves the job MATCHED → IN_PROGRESS.
    Digital jobs start automatically when the escrow is HELD (see payments).
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    @transaction.atomic
    def post(self, request, job_id):
        job = get_object_or_404(
            TransportJob.objects.select_for_update(), id=job_id
        )

        offer = job.offers.filter(
            status=Offer.Status.ACCEPTED,
            transporter=request.user
        ).first()
        if not offer:
            return Response(
                {'error': 'Vous n\'êtes pas assigné à cette mission.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if job.status != TransportJob.Status.MATCHED:
            return Response(
                {'error': f'La mission n\'est pas en attente de démarrage. Statut actuel : {job.status}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        from payments.models import Booking
        booking = Booking.objects.filter(job=job).first()
        if not booking:
            return Response(
                {'error': 'Aucune réservation trouvée pour cette mission.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if booking.payment_method != Booking.PaymentMethod.COD:
            return Response(
                {'error': 'Cette mission est en paiement digital : elle démarrera automatiquement une fois le paiement du client sécurisé.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        job.status = TransportJob.Status.IN_PROGRESS
        job.save()

        # System message + notify client (best effort)
        try:
            from messaging.services import get_or_create_conversation, send_system_message
            get_or_create_conversation(job)
            send_system_message(
                job,
                "Le transporteur a confirmé le démarrage (paiement en espèces à la livraison). "
                "La mission est maintenant en cours.",
                actor=request.user,
                code='JOB_STARTED_COD',
            )
        except Exception:
            logger.exception('JOB_STARTED_MESSAGE_FAILED: job_id=%s', job.id)
        try:
            from notifications.services import notify
            # Le vrai client : sur un trajet retour, job.owner est le transporteur.
            client = get_job_client(job)
            if client is None:
                raise ValueError('mission sans client engagé')
            notify(
                user=client,
                notification_type='JOB_STARTED',
                title='Mission démarrée',
                message=f'Le transporteur a confirmé le démarrage de la mission #{job.id} (paiement à la livraison).',
                metadata={'job_id': job.id, 'i18n': 'JOB_STARTED_COD'},
            )
        except Exception:
            logger.exception('JOB_STARTED_NOTIFICATION_FAILED: job_id=%s', job.id)

        return Response({
            'message': 'Démarrage confirmé. La mission est en cours.',
            'job': TransportJobDetailSerializer(job, context={'request': request}).data
        })
