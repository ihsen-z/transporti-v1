"""
Partage de position : ce qui s'écrit en base et ce qui se notifie.

Le calcul (flou, région, distance) vit dans `position.py`. Ici, les règles :

* une position ne se partage que pendant une mission EN COURS ;
* le client peut demander la position une fois par quart d'heure ;
* un partage clôt la demande ouverte et prévient le client.
"""
from __future__ import annotations

import logging
from datetime import timedelta
from typing import Optional

from django.utils import timezone

from .models import JobEvent, JobPosition, PositionRequest
from .participants import get_job_client, get_job_transporter
from .position import approximate


logger = logging.getLogger('transporti')

# Une demande par quart d'heure : le transporteur conduit.
REQUEST_COOLDOWN = timedelta(minutes=15)
# Deux partages manuels trop rapprochés n'apprennent rien au client.
SHARE_MIN_INTERVAL = timedelta(seconds=60)


def _notify(user, title: str, message: str, metadata: dict) -> None:
    """Prévenir sans jamais faire échouer l'action : au mieux."""
    if user is None:
        return
    try:
        from notifications.services import notify
        notify(user=user, notification_type='JOB_STARTED',
               title=title, message=message, metadata=metadata)
    except Exception:
        logger.exception('POSITION_NOTIFICATION_FAILED: user_id=%s', user.id)


def open_request(job) -> Optional[PositionRequest]:
    """La demande du client restée sans réponse, s'il y en a une."""
    return job.position_requests.filter(answered_at__isnull=True).first()


def too_soon_to_share(job) -> bool:
    """Un partage manuel vient-il d'avoir lieu ?"""
    last = job.positions.first()
    return bool(last and timezone.now() - last.created_at < SHARE_MIN_INTERVAL)


def record_position(job, actor, lat: float, lng: float, source: str) -> JobPosition:
    """Enregistre la position floue, clôt la demande ouverte, prévient le client."""
    loaded = job.events.filter(event=JobEvent.EventType.LOADED).exists()
    approx = approximate(job, lat, lng, loaded=loaded)

    pending = open_request(job)
    if pending is not None and source == JobPosition.Source.MANUAL:
        source = JobPosition.Source.REQUEST  # c'est la réponse à la demande

    position = JobPosition.objects.create(
        job=job, actor=actor, source=source, region=approx.region,
        leg=approx.leg, remaining_km=approx.remaining_km,
        progress_pct=approx.progress_pct,
    )
    job.position_requests.filter(answered_at__isnull=True).update(
        answered_at=timezone.now())

    # À un jalon, la notification du jalon part déjà : pas de doublon.
    if source != JobPosition.Source.MILESTONE:
        _notify(
            get_job_client(job),
            title='Position du transporteur',
            message=f'Le transporteur est dans la région de {approx.region}.',
            metadata={'job_id': job.id, 'i18n': 'POSITION_SHARED', 'from': approx.region},
        )
    return position


def next_request_at(job):
    """Quand le client pourra redemander, ou None s'il le peut déjà."""
    last = job.position_requests.first()
    if last is None:
        return None
    allowed = last.created_at + REQUEST_COOLDOWN
    return allowed if allowed > timezone.now() else None


def create_request(job, client) -> PositionRequest:
    """Ouvre une demande et prévient le transporteur."""
    request = PositionRequest.objects.create(job=job, requested_by=client)
    _notify(
        get_job_transporter(job),
        title='Votre client demande où vous en êtes',
        message='Partagez votre position d\'un appui : il saura que vous êtes en route.',
        metadata={'job_id': job.id, 'i18n': 'POSITION_REQUESTED'},
    )
    return request


def position_state(job) -> dict:
    """Ce que les deux parties voient : dernière position et demande en cours."""
    last = job.positions.first()
    pending = open_request(job)
    retry_at = next_request_at(job)
    return {
        'last': None if last is None else {
            'region': last.region,
            'leg': last.leg,
            'remaining_km': last.remaining_km,
            'progress_pct': last.progress_pct,
            'source': last.source,
            'created_at': last.created_at.isoformat(),
        },
        'request_pending': pending is not None,
        'requested_at': pending.created_at.isoformat() if pending else None,
        'next_request_at': retry_at.isoformat() if retry_at else None,
    }
