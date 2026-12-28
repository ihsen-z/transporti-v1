"""
Notifications Services - Transporti V1
Core notification service and event-driven auto-creation.

RULES:
- All notifications logged
- No exceptions propagated from auto-notify (fail-safe)
- Metadata always serializable
"""
import logging
from functools import partial

from django.utils import timezone
from django.db import transaction

from .models import Notification, NotificationType, NotificationCategory

logger = logging.getLogger('transporti')


def _job_parties(job):
    """
    (client, transporteur) d'une mission, quel que soit le canal.

    Sur un trajet retour, ``job.owner`` est le TRANSPORTEUR : notifier
    ``job.owner`` en pensant joindre le client oubliait le client et doublait
    les notifications du transporteur. logistics/participants.py est la seule
    source de vérité ; import local pour éviter un import circulaire.
    """
    from logistics.participants import get_job_client, get_job_transporter
    return get_job_client(job), get_job_transporter(job)


# Coarse category → the concrete NotificationType stored on the row. Used by
# create_notification(), whose callers reason in categories rather than in the
# event-level types kept for backward compatibility.
CATEGORY_DEFAULT_TYPE = {
    NotificationCategory.JOB: NotificationType.OFFER_RECEIVED,
    NotificationCategory.PAYMENT: NotificationType.ESCROW_HELD,
    NotificationCategory.DISPUTE: NotificationType.DISPUTE_OPENED,
    NotificationCategory.REVIEW: NotificationType.REVIEW_RECEIVED,
    NotificationCategory.TRUST: NotificationType.TRUST_SCORE_CHANGED,
    NotificationCategory.SYSTEM: NotificationType.SYSTEM_ALERT,
}


# =============================================================================
# CORE SERVICE
# =============================================================================

def notify(
    user,
    notification_type: str,
    title: str,
    message: str,
    metadata: dict = None
) -> Notification:
    """
    Create a notification for a user.
    Also triggers push notification delivery to registered mobile devices.
    
    Args:
        user: User to notify
        notification_type: NotificationType value
        title: Short title
        message: Full message
        metadata: Optional context dict
    
    Returns:
        Created Notification
    """
    notification = Notification.objects.create(
        user=user,
        type=notification_type,
        title=title[:200],
        message=message[:1000],
        metadata=metadata or {}
    )
    
    # Trigger push notification (fail-safe — never blocks DB notification)
    try:
        from .push_service import send_push_notification
        from .traduction import texte_du_push
        titre_push, corps_push = texte_du_push(user, title, message, metadata)
        send_push_notification(
            user=user,
            title=titre_push[:200],
            body=corps_push[:500],
            data={
                'notification_id': str(notification.id),
                'type': notification_type,
                **(metadata or {}),
            },
        )
    except Exception as e:
        logger.error(
            f"PUSH_TRIGGER_FAILED: notification_id={notification.id}, "
            f"user_id={user.id}, error={str(e)}"
        )

    # L'e-mail part après l'enregistrement : jamais pour une action annulée.
    from .emails_evenements import envoyer_email_evenement
    transaction.on_commit(
        partial(envoyer_email_evenement, user, title, message, metadata or {}))

    return notification


def create_notification(
    user=None,
    user_id: int = None,
    title: str = '',
    message: str = '',
    category: str = None,
    metadata: dict = None,
) -> Notification:
    """
    Category-oriented adapter over :func:`notify`.

    Three call sites already used this signature — counter-offer received,
    counter-offer accepted, and the expire_stale_offers command — but the
    function had never been written. Every call raised ImportError inside a bare
    ``except Exception: pass``, so those three events silently produced NO
    notification at all, in the database or in push.

    Accepts ``user`` or ``user_id`` (the management command has only the id),
    and a coarse ``category`` which is resolved to a concrete
    ``NotificationType`` through CATEGORY_DEFAULT_TYPE.
    """
    if user is None:
        if user_id is None:
            raise ValueError('create_notification requires either user or user_id')
        from django.contrib.auth import get_user_model
        user = get_user_model().objects.filter(id=user_id).first()
        if user is None:
            raise ValueError(f'create_notification: unknown user_id={user_id}')

    notification_type = CATEGORY_DEFAULT_TYPE.get(
        (category or '').upper(), NotificationType.SYSTEM_ALERT
    )

    return notify(
        user=user,
        notification_type=notification_type,
        title=title,
        message=message,
        metadata=metadata,
    )


def mark_as_read(notification: Notification) -> Notification:
    """
    Mark a notification as read.
    
    Args:
        notification: Notification instance
    
    Returns:
        Updated Notification
    """
    if not notification.is_read:
        notification.is_read = True
        notification.read_at = timezone.now()
        notification.save(update_fields=['is_read', 'read_at'])
        
        logger.debug(
            f"NOTIFICATION_READ: id={notification.id}, user_id={notification.user_id}"
        )
    
    return notification


def mark_all_read(user) -> int:
    """
    Mark all unread notifications as read for a user.
    
    Returns:
        Number of notifications marked as read
    """
    count = Notification.objects.filter(
        user=user,
        is_read=False
    ).update(
        is_read=True,
        read_at=timezone.now()
    )
    
    if count > 0:
        logger.info(f"NOTIFICATIONS_BULK_READ: user_id={user.id}, count={count}")
    
    return count


def get_unread_count(user) -> int:
    """Get count of unread notifications."""
    return Notification.objects.filter(user=user, is_read=False).count()


# =============================================================================
# AUTO-NOTIFY HELPERS (Fail-safe)
# =============================================================================

def _safe_notify(user, notification_type, title, message, metadata=None):
    """Wrapper that catches all exceptions to prevent cascading failures."""
    try:
        return notify(user, notification_type, title, message, metadata)
    except Exception as e:
        logger.error(
            f"NOTIFICATION_FAILED: type={notification_type}, user_id={user.id if user else None}, "
            f"error={str(e)}"
        )
        return None


# =============================================================================
# OFFER EVENT NOTIFICATIONS
# =============================================================================

def notify_offer_received(job, offer):
    """Notify client about new offer."""
    return _safe_notify(
        user=job.owner,
        notification_type=NotificationType.OFFER_RECEIVED,
        title="Nouvelle offre reçue",
        message=f"Vous avez reçu une offre de {offer.total_price} TND pour votre demande de transport.",
        metadata={
            'job_id': job.id,
            'offer_id': offer.id,
            'amount': str(offer.total_price),
            'transporter_id': offer.transporter_id
        }
    )


def notify_offer_accepted(offer):
    """Notify transporter their offer was accepted."""
    return _safe_notify(
        user=offer.transporter,
        notification_type=NotificationType.OFFER_ACCEPTED,
        title="Offre acceptée !",
        message=f"Votre offre de {offer.total_price} TND a été acceptée. Préparez-vous pour la mission.",
        metadata={
            'job_id': offer.job_id,
            'offer_id': offer.id,
            'amount': str(offer.total_price)
        }
    )


def notify_offer_rejected(offer, reason: str = ""):
    """Notify transporter their offer was rejected."""
    msg = f"Votre offre de {offer.total_price} TND n'a pas été retenue."
    if reason:
        msg += f" Raison : {reason}"
    
    return _safe_notify(
        user=offer.transporter,
        notification_type=NotificationType.OFFER_REJECTED,
        title="Offre non retenue",
        message=msg,
        metadata={
            'job_id': offer.job_id,
            'offer_id': offer.id
        }
    )


# =============================================================================
# ESCROW EVENT NOTIFICATIONS
# =============================================================================

def notify_escrow_released(escrow):
    """Notify transporter that escrow was released."""
    job = escrow.booking_reference
    try:
        transporter = job.accepted_offer.transporter
    except AttributeError:
        return None
    
    return _safe_notify(
        user=transporter,
        notification_type=NotificationType.ESCROW_RELEASED,
        title="Paiement libéré",
        message=f"Le paiement de {escrow.amount} TND a été libéré sur votre compte.",
        metadata={
            'job_id': job.id,
            'escrow_id': escrow.id,
            'amount': str(escrow.amount)
        }
    )


def notify_escrow_refunded(escrow):
    """Notify client that escrow was refunded."""
    job = escrow.booking_reference
    client, _ = _job_parties(job)
    if client is None:
        return None

    return _safe_notify(
        user=client,
        notification_type=NotificationType.ESCROW_REFUNDED,
        title="Remboursement effectué",
        message=f"Votre paiement de {escrow.amount} TND a été remboursé.",
        metadata={
            'job_id': job.id,
            'escrow_id': escrow.id,
            'amount': str(escrow.amount)
        }
    )


def notify_escrow_blocked(job, reason: str):
    """Notify involved parties that escrow is blocked."""
    notifications = []
    client, transporter = _job_parties(job)

    # Notify client (TransportJob n'a pas d'attribut « client »)
    if client is not None:
        notifications.append(_safe_notify(
            user=client,
            notification_type=NotificationType.ESCROW_BLOCKED,
            title="⏸️ Paiement en attente",
            message=f"Le paiement est bloqué : {reason}",
            metadata={'job_id': job.id, 'reason': reason}
        ))

    # Notify transporter
    if transporter is not None:
        notifications.append(_safe_notify(
            user=transporter,
            notification_type=NotificationType.ESCROW_BLOCKED,
            title="⏸️ Paiement en attente",
            message=f"La libération du paiement est bloquée : {reason}",
            metadata={'job_id': job.id, 'reason': reason}
        ))

    return notifications


# =============================================================================
# DISPUTE EVENT NOTIFICATIONS
# =============================================================================

def notify_dispute_opened(dispute):
    """Notify both parties about new dispute."""
    notifications = []
    job = dispute.job
    
    # Notify the other party (client et transporteur selon le canal)
    client, transporter = _job_parties(job)
    if client is not None and dispute.opened_by_id == client.id:
        other_party = transporter
    else:
        other_party = client
    
    if other_party:
        notifications.append(_safe_notify(
            user=other_party,
            notification_type=NotificationType.DISPUTE_OPENED,
            title="Litige ouvert",
            message="Un litige a été ouvert concernant votre mission de transport.",
            metadata={
                'job_id': job.id,
                'dispute_id': dispute.id,
                'reason': dispute.reason,
                'i18n': 'DISPUTE_OPENED',
            }
        ))
    
    return notifications


def notify_dispute_resolved(dispute, resolution: str):
    """Notify both parties about dispute resolution."""
    notifications = []
    job = dispute.job
    
    for user in _job_parties(job):
        if user:
            notifications.append(_safe_notify(
                user=user,
                notification_type=NotificationType.DISPUTE_RESOLVED,
                title="Litige résolu",
                message=f"Le litige a été résolu. Résolution : {resolution}",
                metadata={
                    'job_id': job.id,
                    'dispute_id': dispute.id,
                    'resolution': resolution,
                    'i18n': 'DISPUTE_RESOLVED',
                }
            ))
    
    return notifications


def notify_dispute_rejected(dispute, reason: str):
    """Les deux parties apprennent que le litige est clos sans suite."""
    return [
        _safe_notify(
            user=user,
            notification_type=NotificationType.DISPUTE_RESOLVED,
            title="Litige rejeté",
            message=f"Le litige a été examiné puis rejeté. Décision : {reason}",
            metadata={
                'job_id': dispute.job.id,
                'dispute_id': dispute.id,
                'resolution': reason,
                'i18n': 'DISPUTE_REJECTED',
            }
        )
        for user in _job_parties(dispute.job) if user
    ]


# =============================================================================
# TRUST EVENT NOTIFICATIONS
# =============================================================================

def notify_trust_blocked(user, action: str, reason: str):
    """Notify user when action is blocked by trust."""
    return _safe_notify(
        user=user,
        notification_type=NotificationType.TRUST_BLOCKED,
        title="Action bloquée",
        message=f"Votre action ({action}) a été bloquée : {reason}",
        metadata={
            'action': action,
            'reason': reason
        }
    )


def notify_trust_override_granted(user, scope: str, admin_note: str = ""):
    """Notify user about trust override."""
    return _safe_notify(
        user=user,
        notification_type=NotificationType.TRUST_OVERRIDE_GRANTED,
        title="Accès accordé",
        message=f"Un accès spécial a été accordé pour : {scope}",
        metadata={
            'scope': scope,
            'admin_note': admin_note
        }
    )


def notify_verification_result(user, approved: bool, reason: str = ""):
    """Notify user about verification result."""
    if approved:
        return _safe_notify(
            user=user,
            notification_type=NotificationType.VERIFICATION_APPROVED,
            title="Compte vérifié",
            message="Votre compte a été vérifié. Vous pouvez maintenant accéder à toutes les fonctionnalités.",
            metadata={'i18n': 'VERIFICATION_APPROVED'}
        )
    else:
        return _safe_notify(
            user=user,
            notification_type=NotificationType.VERIFICATION_REJECTED,
            title="Vérification rejetée",
            message=f"Votre vérification n'a pas été approuvée. {reason}",
            metadata={'reason': reason, 'i18n': 'VERIFICATION_REJECTED', 'note': reason}
        )


# =============================================================================
# JOB EVENT NOTIFICATIONS
# =============================================================================

def notify_job_completed(job):
    """Notify both parties about job completion."""
    notifications = []
    client, transporter = _job_parties(job)

    if client is not None:
        notifications.append(_safe_notify(
            user=client,
            notification_type=NotificationType.JOB_COMPLETED,
            title="Mission terminée",
            message="Votre transport a été livré avec succès. N'oubliez pas de laisser un avis !",
            metadata={'job_id': job.id, 'i18n': 'JOB_COMPLETED_CLIENT'}
        ))

    if transporter is not None:
        notifications.append(_safe_notify(
            user=transporter,
            notification_type=NotificationType.JOB_COMPLETED,
            title="Mission terminée",
            message="Vous avez complété la mission de transport avec succès.",
            metadata={'job_id': job.id, 'i18n': 'JOB_COMPLETED_TRANSPORTER'}
        ))

    return notifications


def notify_job_cancelled(job):
    """Notify transporter about job cancellation."""
    try:
        accepted_offer = job.offers.filter(status='ACCEPTED').first()
        if accepted_offer:
            return _safe_notify(
                user=accepted_offer.transporter,
                notification_type=NotificationType.JOB_CANCELLED,
                title="Mission annulée",
                message="La mission de transport a été annulée par le client.",
                metadata={'job_id': job.id, 'i18n': 'JOB_CANCELLED_BY_CLIENT', 'note': ''}
            )
    except Exception:
        logger.exception('JOB_CANCELLED_NOTIFICATION_FAILED: job_id=%s', job.id)
    return None


def notify_job_cancelled_by_admin(job, reason: str):
    """
    Prévient le client ET le transporteur qu'un administrateur a annulé.

    C'est ce que la fenêtre d'annulation promet à l'administrateur ; pendant
    des mois rien ne partait.
    """
    # Les gouvernorats sont facultatifs sur une mission : sans eux, on la
    # désigne par son numéro plutôt que d'écrire « Le transport → ».
    if job.pickup_governorate and job.dropoff_governorate:
        trajet = f"{job.pickup_governorate} → {job.dropoff_governorate}"
        cle = 'JOB_CANCELLED_BY_ADMIN'
    else:
        trajet = f"n° {job.id}"
        cle = 'JOB_CANCELLED_BY_ADMIN_NUMBER'
    return [
        _safe_notify(
            user=partie,
            notification_type=NotificationType.JOB_CANCELLED,
            title="Transport annulé",
            message=f"Le transport {trajet} a été annulé par l'équipe Transporti. Motif : {reason}",
            metadata={
                'job_id': job.id, 'i18n': cle,
                'from': job.pickup_governorate, 'to': job.dropoff_governorate,
                'note': reason,
            },
        )
        for partie in _job_parties(job) if partie is not None
    ]


def notify_transporter_cancelled(job, transporter, reason: str = "", client=None):
    """Notify the client that the assigned transporter cancelled the mission.

    (Was imported by TransporterCancelView but never implemented — audit
    Sprint 0, bug latent n°3.)

    ``client`` : à fournir quand l'appel a lieu après l'annulation (envoi
    différé) — sur un trajet retour, le client n'est alors plus retrouvable
    depuis la mission.
    """
    name = f"{transporter.first_name} {transporter.last_name}".strip() or transporter.email
    message = f"Le transporteur {name} a annulé la mission. Elle est de nouveau ouverte aux offres."
    if reason:
        message += f" Raison : {reason}"
    if client is None:
        client, _ = _job_parties(job)
    if client is None:
        return None
    return _safe_notify(
        user=client,
        notification_type=NotificationType.JOB_CANCELLED,
        title="Le transporteur a annulé",
        message=message,
        metadata={
            'job_id': job.id, 'i18n': 'JOB_CANCELLED_BY_TRANSPORTER',
            'name': name, 'note': reason or '',
        }
    )


# =============================================================================
# REVIEW EVENT NOTIFICATIONS
# =============================================================================

def notify_review_received(review):
    """Prévient la personne évaluée qu'un avis vient d'être déposé sur elle."""
    # La note n'est pas dans le message : l'avis peut rester masqué tant que
    # l'autre partie n'a pas noté à son tour (reviews/models.py).
    return _safe_notify(
        user=review.target,
        notification_type=NotificationType.REVIEW_RECEIVED,
        title="Nouvel avis reçu",
        message=f"Vous avez reçu un avis sur la mission #{review.job_id}.",
        metadata={'job_id': review.job_id, 'review_id': review.id, 'i18n': 'REVIEW_RECEIVED'},
    )
