"""
Ce qu'une annulation doit aux autres : fermer les demandes en attente et
prévenir les personnes concernées.
"""
import logging
from functools import partial

from django.db import transaction

logger = logging.getLogger('transporti')


def refuser_demandes_en_attente(job, response_message, title, message, i18n) -> int:
    """
    Refuse les demandes encore ouvertes sur un trajet retour et prévient leurs
    clients. Renvoie le nombre de demandes refusées.

    Sans cela, un client garderait une demande « en attente » sur un trajet qui
    n'aura jamais lieu.
    """
    from notifications.services import _safe_notify
    from .models import ReturnTripRequest

    en_attente = list(
        job.trip_requests.filter(status__in=['PENDING', 'COUNTERED']).select_related('client')
    )
    job.trip_requests.filter(id__in=[d.id for d in en_attente]).update(
        status=ReturnTripRequest.Status.REJECTED,
        response_message=response_message,
    )
    for demande in en_attente:
        # Après l'enregistrement : un push lent ne doit pas retenir le verrou.
        transaction.on_commit(partial(
            _safe_notify,
            user=demande.client,
            notification_type='TRIP_REQUEST_REJECTED',
            title=title,
            message=message,
            metadata={'job_id': job.id, 'request_id': demande.id, 'i18n': i18n},
        ))
    return len(en_attente)


def annoncer_annulation_admin(job, reason: str) -> None:
    """
    Suites d'une annulation décidée par l'administration.

    Le client et le transporteur reçoivent le motif. Les clients dont la
    demande attendait encore apprennent seulement que le trajet est annulé :
    le motif peut mettre en cause quelqu'un, il ne les regarde pas.

    Ne lève jamais d'exception : l'annulation est déjà enregistrée, un souci de
    notification ne doit pas la faire passer pour un échec.
    """
    try:
        from notifications.services import notify_job_cancelled_by_admin
        notify_job_cancelled_by_admin(job, reason)
        refuser_demandes_en_attente(
            job,
            response_message="Ce trajet a été annulé par l'équipe Transporti.",
            title='Trajet annulé',
            message="Le trajet retour sur lequel vous aviez une demande a été "
                    "annulé par l'équipe Transporti.",
            i18n='TRIP_CANCELLED_BY_ADMIN',
        )
    except Exception as e:
        logger.error(f"ADMIN_CANCEL_NOTIFY_FAILED: job={job.id}, error={e}")
