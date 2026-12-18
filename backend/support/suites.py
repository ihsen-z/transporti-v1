"""Ce que les deux parties apprennent quand un litige s'ouvre ou se ferme.

Le litige est déjà enregistré quand on arrive ici : un souci de messagerie ou de
notification ne doit pas le faire passer pour un échec. Il est en revanche
toujours journalisé — avalé en silence, il a caché pendant des semaines que
l'autre partie n'était jamais prévenue.
"""
import logging

from messaging.models import Conversation
from messaging.services import send_system_message
from notifications.services import (
    notify_dispute_opened, notify_dispute_rejected, notify_dispute_resolved,
)

logger = logging.getLogger('transporti')

MOTIFS = {
    'DAMAGED_ITEMS': 'marchandise endommagée',
    'NO_SHOW': 'absence au rendez-vous',
    'PAYMENT_ISSUE': 'problème de paiement',
    'LATE_DELIVERY': 'retard de livraison',
    'HARASSMENT': 'harcèlement',
    'FRAUD': 'suspicion de fraude',
    'OTHER': 'autre motif',
}


def _sans_echec(etape: str, dispute, action) -> None:
    try:
        action()
    except Exception as e:
        logger.error(f"DISPUTE_FOLLOWUP_FAILED: dispute={dispute.id}, step={etape}, error={e}")


def annoncer_ouverture(dispute) -> None:
    """Verrouille la conversation et prévient l'autre partie."""

    def verrouiller():
        conversation = Conversation.objects.filter(job=dispute.job).first()
        if conversation is None:
            return
        conversation.lock()
        send_system_message(
            job=dispute.job,
            content=(
                f"Litige ouvert : {MOTIFS.get(dispute.reason, dispute.reason)}\n"
                "La conversation est temporairement verrouillée "
                "pendant l'examen du litige par notre équipe."
            ),
            code='DISPUTE_OPENED',
            params={'reason': str(dispute.reason)},
        )

    _sans_echec('conversation', dispute, verrouiller)
    _sans_echec('notification', dispute, lambda: notify_dispute_opened(dispute))


def annoncer_cloture(dispute, notes: str) -> None:
    """Rouvre la conversation et donne la décision aux deux parties."""
    rejete = dispute.status == dispute.Status.REJECTED

    def rouvrir():
        conversation = Conversation.objects.filter(job=dispute.job).first()
        if conversation is None:
            return
        conversation.unlock()
        titre = 'Litige rejeté' if rejete else 'Litige résolu'
        send_system_message(
            job=dispute.job,
            content=(
                f"{titre} — La conversation est à nouveau ouverte.\n"
                f"Décision : {notes[:100]}"
            ),
            code='DISPUTE_REJECTED' if rejete else 'DISPUTE_RESOLVED',
            params={'resolution': notes[:100]},
        )

    annoncer = notify_dispute_rejected if rejete else notify_dispute_resolved
    _sans_echec('conversation', dispute, rouvrir)
    _sans_echec('notification', dispute, lambda: annoncer(dispute, notes))
