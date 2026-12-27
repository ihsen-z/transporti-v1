"""Fin de mission : livraison confirmée."""
import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from django.shortcuts import get_object_or_404
from ...models import TransportJob, Offer
from users.permissions import RequireRole


logger = logging.getLogger('transporti')


class JobCompleteView(APIView):
    """
    POST /api/jobs/{id}/complete/
    Body: { "pin": "1234", "pod_photo_url"?: str }
    Transporter marks job as delivered. Sprint 6 (D3'/D7): when a Booking
    exists, the CLIENT's 4-digit delivery PIN is required — no more
    proof-less one-click completion.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    # Tout ou rien : statut « livrée », dette de commission et événement sont
    # écrits ensemble. Avant, une erreur après le changement de statut laissait
    # une mission livrée sans commission, impossible à rejouer.
    @transaction.atomic
    def post(self, request, job_id):
        # Ligne verrouillée : deux envois simultanés, ou une annulation en
        # même temps, passent l'un après l'autre et relisent le vrai statut.
        job = get_object_or_404(TransportJob.objects.select_for_update(), id=job_id)

        # Verify transporter is the assignee
        offer = job.offers.filter(status=Offer.Status.ACCEPTED, transporter=request.user).first()
        if not offer:
            return Response({'error': 'Vous n\'êtes pas assigné à cette mission.'}, status=status.HTTP_403_FORBIDDEN)

        if job.status != TransportJob.Status.IN_PROGRESS:
            return Response({'error': 'La mission n\'est pas en cours.'}, status=status.HTTP_400_BAD_REQUEST)

        # D7 — POD: PIN check when a payment contract exists (post-D3 missions)
        from payments.models import Booking
        booking = Booking.objects.filter(job=job).first()
        pod_photo_url = str(request.data.get('pod_photo_url', '')).strip()
        if booking:
            pin = str(request.data.get('pin', '')).strip()
            if not pin:
                return Response(
                    {'error': 'Code de livraison requis. Demandez les 4 chiffres au client à la réception.',
                     'code': 'PIN_REQUIRED'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            # Compteur d'échecs : 5 codes faux → saisie bloquée 15 minutes.
            from payments.delivery_pin import PIN_INVALID, PIN_LOCKED, check_delivery_pin
            result = check_delivery_pin(booking, pin)
            if result.status == PIN_LOCKED and result.permanent:
                # 3e blocage : fermé jusqu'à intervention, pas de délai à attendre.
                return Response(
                    {'error': 'Trop de codes faux sur cette livraison. La saisie est bloquée : '
                              'contactez le support Transporti.',
                     'code': PIN_LOCKED},
                    status=status.HTTP_423_LOCKED
                )
            if result.status == PIN_LOCKED:
                minutes = max(1, -(-result.retry_after_seconds // 60))  # arrondi au-dessus
                response = Response(
                    {'error': f'Trop de codes faux. Saisie bloquée, réessayez dans {minutes} min.',
                     'code': PIN_LOCKED,
                     'retry_after_seconds': result.retry_after_seconds},
                    status=status.HTTP_423_LOCKED
                )
                response['Retry-After'] = str(result.retry_after_seconds)
                return response
            if result.status == PIN_INVALID:
                return Response(
                    {'error': 'Code de livraison incorrect.', 'code': PIN_INVALID,
                     'remaining_attempts': result.remaining_attempts},
                    status=status.HTTP_400_BAD_REQUEST
                )

        job.status = TransportJob.Status.COMPLETED
        job.save()

        # D13 — COD: the cash never transits through the escrow, so the
        # platform's commission has to be booked as a debt owed by the
        # transporter. This call was missing entirely: a delivered COD mission
        # produced no CommissionLedger entry at all, meaning the platform
        # invoiced nothing and the transporter's wallet stayed at 0 TND.
        if booking and booking.payment_method == Booking.PaymentMethod.COD:
            try:
                from payments.services import create_commission_debt_on_cod
                create_commission_debt_on_cod(job, booking.accepted_offer)
            except ValueError as exc:
                # Seul cas restant : une dette déjà inscrite pour ce job (rejeu).
                # Le refus de confiance, lui, ne fait plus perdre la dette :
                # create_commission_debt_on_cod l'inscrit et signale l'anomalie.
                logger.warning(
                    'COD_COMMISSION_DEBT_DUPLICATE: job_id=%s reason=%s', job.id, exc
                )

        # L'événement DELIVERED porte la preuve : il fait partie de la livraison,
        # donc de la même transaction (pas d'erreur avalée ici).
        from ...models import JobEvent
        JobEvent.objects.create(
            job=job, event='DELIVERED', actor=request.user,
            metadata={'pod_photo_url': pod_photo_url, 'pin_verified': bool(booking)},
        )

        # Messages et notifications partent APRÈS l'enregistrement : rien n'est
        # annoncé si la transaction est annulée, et leur échec ne la casse pas.
        transaction.on_commit(lambda: _annoncer_livraison(job))

        return Response({'message': 'Job marked as completed.'})


def _annoncer_livraison(job):
    """Verrouille la conversation et prévient les deux parties.

    Appelée après l'enregistrement de la livraison. Un échec ici ne doit
    jamais remettre la livraison en cause : il est journalisé, pas propagé.
    """
    try:
        from messaging.models import Conversation
        from messaging.services import send_system_message
        conv = Conversation.objects.filter(job=job).first()
        if conv:
            conv.lock()
            send_system_message(
                job=job,
                content=(
                    "Mission terminée — La livraison a été confirmée.\n"
                    "La conversation est maintenant verrouillée.\n"
                    "En cas de problème, vous pouvez ouvrir un litige."
                ),
                code='JOB_COMPLETED',
            )
    except Exception:
        logger.exception('JOB_COMPLETED_MESSAGE_FAILED: job_id=%s', job.id)

    try:
        from notifications.services import notify_job_completed
        notify_job_completed(job)
    except Exception:
        logger.exception('JOB_COMPLETED_NOTIFICATION_FAILED: job_id=%s', job.id)
