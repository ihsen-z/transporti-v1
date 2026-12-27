"""Annulation et changement de statut forcé d'un transport."""
import logging
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db import transaction
from users.permissions import RequireRole
from logistics.admin_transitions import appliquer_suites
from logistics.cancellation import annoncer_annulation_admin
from logistics.models import TransportJob
from payments.models import EscrowTransaction


logger = logging.getLogger('transporti')


class AdminJobCancelView(APIView):
    """
    POST /api/admin/jobs/<id>/cancel/
    Admin cancels a job with mandatory reason.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN')]

    def post(self, request, pk):
        from rest_framework import status as drf_status
        job = TransportJob.objects.filter(pk=pk).first()
        if not job:
            return Response({'error': 'Job introuvable.'}, status=drf_status.HTTP_404_NOT_FOUND)

        if job.status == 'CANCELLED':
            return Response({'error': 'Ce job est déjà annulé.'}, status=drf_status.HTTP_400_BAD_REQUEST)

        if job.status == 'COMPLETED':
            return Response({'error': 'Impossible d\'annuler un job terminé.'}, status=drf_status.HTTP_400_BAD_REQUEST)

        reason = request.data.get('reason', '').strip()
        if not reason:
            return Response({'error': 'La raison est obligatoire.'}, status=drf_status.HTTP_400_BAD_REQUEST)

        old_status = job.status
        job.status = 'CANCELLED'
        job.save(update_fields=['status', 'updated_at'])

        # Refund any HELD escrow transactions
        refunded_count = 0
        try:
            # Par le service de remboursement, pas par une écriture directe :
            # lui seul crée la demande de remboursement qui entre dans la file.
            from payments.services import refund_escrow
            refunded_count = 1 if refund_escrow(job, reason=f"Annulation admin : {reason}") else 0
            if refunded_count > 0:
                logger.info(
                    f"ADMIN_ACTION: escrow_refunded | admin={request.user.email} "
                    f"| job={job.id} | refunded={refunded_count} escrow(s)"
                )
        except Exception as e:
            logger.warning(f"Escrow refund failed for job #{job.id}: {e}")

        # Audit trail
        try:
            from admin_audit.services import log_admin_action
            log_admin_action(
                request, 'JOB_CANCELLED', 'job', job.id,
                target_label=f'Job #{job.id} annulé ({old_status} → CANCELLED)',
                details={'reason': reason, 'old_status': old_status, 'escrows_refunded': refunded_count},
            )
        except Exception as e:
            logger.warning(f"Audit log failed for job cancel #{job.id}: {e}")

        annoncer_annulation_admin(job, reason)

        return Response({
            'message': f'Job #{job.id} annulé avec succès.',
            'status': 'CANCELLED',
            'escrowsRefunded': refunded_count,
        })


class AdminJobForceStatusView(APIView):
    """
    PATCH /api/admin/jobs/<id>/status/
    Admin forces a status change with mandatory reason.
    Validates transition rules and syncs escrow state.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('ADMIN')]

    # J2: Valid status transitions (business rules)
    VALID_TRANSITIONS = {
        'DRAFT': ['PUBLISHED', 'CANCELLED'],
        'PUBLISHED': ['MATCHED', 'CANCELLED', 'DRAFT'],
        'MATCHED': ['IN_PROGRESS', 'PUBLISHED', 'CANCELLED'],
        'IN_PROGRESS': ['COMPLETED', 'CANCELLED', 'DISPUTED'],
        'COMPLETED': [],  # Terminal state
        'CANCELLED': ['DRAFT'],  # Exceptional reopening
        'DISPUTED': ['IN_PROGRESS', 'CANCELLED'],
    }

    # Statut, commission et nettoyage de la réservation sont écrits ensemble.
    @transaction.atomic
    def patch(self, request, pk):
        from rest_framework import status as drf_status
        job = TransportJob.objects.select_for_update().filter(pk=pk).first()
        if not job:
            return Response({'error': 'Job introuvable.'}, status=drf_status.HTTP_404_NOT_FOUND)

        new_status = request.data.get('status', '').strip().upper()
        reason = request.data.get('reason', '').strip()

        allowed = set()
        for v in self.VALID_TRANSITIONS.values():
            allowed.update(v)
        allowed.update(self.VALID_TRANSITIONS.keys())

        if not new_status or new_status not in allowed:
            return Response(
                {'error': f'Statut invalide. Valeurs autorisées: {", ".join(sorted(allowed))}'},
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        if not reason:
            return Response({'error': 'La raison est obligatoire.'}, status=drf_status.HTTP_400_BAD_REQUEST)

        if job.status == new_status:
            return Response({'error': f'Le job est déjà en statut {new_status}.'}, status=drf_status.HTTP_400_BAD_REQUEST)

        # J2: Validate transition
        valid_targets = self.VALID_TRANSITIONS.get(job.status, [])
        if new_status not in valid_targets:
            return Response(
                {'error': f'Transition invalide: {job.status} → {new_status}. '
                          f'Transitions autorisées depuis {job.status}: {", ".join(valid_targets) or "aucune (état terminal)"}'},
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        old_status = job.status
        job.status = new_status
        job.save(update_fields=['status', 'updated_at'])

        # Commission d'une course en espèces forcée « livrée », ou réservation
        # défaite quand la mission redevient libre (voir admin_transitions).
        suite = appliquer_suites(job, new_status, reason)

        # J8: Sync escrow state on status change
        escrow_action = None
        try:
            if new_status == 'COMPLETED':
                updated = EscrowTransaction.objects.filter(
                    booking_reference=job, status='HELD'
                ).update(status='RELEASED')
                if updated > 0:
                    escrow_action = f'{updated} escrow(s) libéré(s)'
                    logger.info(f"ADMIN_ACTION: escrow_released | job={job.id} | count={updated}")
            elif new_status == 'CANCELLED':
                from payments.services import refund_escrow
                updated = 1 if refund_escrow(job, reason=f"Annulation admin : {reason}") else 0
                if updated > 0:
                    escrow_action = f'{updated} escrow(s) remboursé(s)'
                    logger.info(f"ADMIN_ACTION: escrow_refunded | job={job.id} | count={updated}")
        except Exception as e:
            logger.warning(f"Escrow sync failed for job #{job.id}: {e}")

        # Audit trail
        try:
            from admin_audit.services import log_admin_action
            log_admin_action(
                request, 'JOB_STATUS_FORCED', 'job', job.id,
                target_label=f'Job #{job.id} : {old_status} → {new_status}',
                details={
                    'reason': reason, 'old_status': old_status,
                    'new_status': new_status, 'escrow_action': escrow_action,
                    'suite': suite,
                },
            )
        except Exception as e:
            logger.warning(f"Audit log failed for force status #{job.id}: {e}")

        # Forcer « annulé » est une annulation comme une autre pour les parties.
        if new_status == 'CANCELLED':
            annoncer_annulation_admin(job, reason)

        response_data = {
            'message': f'Job #{job.id} mis à jour : {old_status} → {new_status}.',
            'status': new_status,
        }
        if escrow_action:
            response_data['escrowAction'] = escrow_action

        return Response(response_data)
