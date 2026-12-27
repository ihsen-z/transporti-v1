"""
Email Service — Transporti
Centralized transactional email system.

Les textes sont dans email_textes.py (français et arabe), la mise en page dans
email_gabarit.py. La langue est celle du profil du destinataire.

Supports:
- CONSOLE backend (development): prints to terminal
- SMTP backend (production): sends via SendGrid/Gmail/etc.

Usage:
    from notifications.emails import send_transactional_email
    send_transactional_email('offer_received', user, context={...})

Configuration via settings.py:
    EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'  # dev
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'     # prod
"""
import logging
from django.core.mail import send_mail
from django.conf import settings

from messaging.system_messages import montant_lisible
from users.langue import langue_de_l_adresse
from .email_gabarit import composer
from .email_textes import TEXTES

logger = logging.getLogger('transporti')


# =============================================================================
# Core Send Function
# =============================================================================

def send_transactional_email(
    template_key: str,
    recipient_email: str,
    context: dict = None,
    recipient_name: str = '',
) -> bool:
    """
    Send a transactional email, in the recipient's language.

    Args:
        template_key: Key from email_textes.TEXTES
        recipient_email: Destination email address
        context: Template context variables
        recipient_name: Recipient name for personalization

    Returns:
        True if email sent successfully, False otherwise
    """
    if template_key not in TEXTES:
        logger.error(f"Unknown email template: {template_key}")
        return False

    ctx = {
        'recipient_name': recipient_name,
        'platform_url': getattr(settings, 'FRONTEND_URL', 'http://localhost:3000'),
        # Vide tant que SUPPORT_EMAIL n'est pas posé : le gabarit masque la ligne.
        'support_email': getattr(settings, 'SUPPORT_EMAIL', ''),
        **(context or {}),
    }
    sujet, plain_message, html_message = composer(
        template_key, langue_de_l_adresse(recipient_email), ctx)

    try:
        sent = send_mail(
            subject=sujet,
            message=plain_message,
            # Lu à l'envoi : l'expéditeur suit toujours le réglage courant.
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient_email],
            html_message=html_message,
            fail_silently=False,
        )
        logger.info(
            # Ni adresse ni sujet : les journaux ne portent pas de donnée personnelle.
            f"EMAIL_SENT: template={template_key}"
        )
        return sent > 0
    except Exception as e:
        logger.error(
            # Type seul : le texte de l'exception porte l'adresse du destinataire
            # (SMTPRecipientsRefused), donnée personnelle hors des journaux.
            f"EMAIL_FAILED: template={template_key}, error={type(e).__name__}"
        )
        return False


# =============================================================================
# Convenience Functions (called from services/signals)
# =============================================================================

def notify_offer_received(job, offer):
    """Notify job owner that a new offer was received."""
    send_transactional_email(
        'offer_received',
        recipient_email=job.owner.email,
        recipient_name=job.owner.first_name,
        context={
            'job_id': job.id,
            'job_description': job.description[:100],
            'offer_price': montant_lisible(offer.total_price),
            'transporter_name': offer.transporter.get_full_name(),
        },
    )


def notify_offer_accepted(offer):
    """Notify transporter that their offer was accepted."""
    send_transactional_email(
        'offer_accepted',
        recipient_email=offer.transporter.email,
        recipient_name=offer.transporter.first_name,
        context={
            'job_id': offer.job.id,
            'offer_price': montant_lisible(offer.total_price),
            'pickup_address': offer.job.pickup_address,
            'dropoff_address': offer.job.dropoff_address,
        },
    )


def notify_job_completed(job):
    """Notify the client that the job is completed."""
    # Le vrai client : sur un trajet retour, job.owner est le transporteur.
    from logistics.participants import get_job_client
    client = get_job_client(job)
    if client is None:
        return
    send_transactional_email(
        'job_completed',
        recipient_email=client.email,
        recipient_name=client.first_name,
        context={'job_id': job.id, 'role': 'client'},
    )


def send_password_reset_notification(user, temp_password: str) -> bool:
    """
    Envoie à l'utilisateur le mot de passe temporaire fixé par un admin.

    C'est le SEUL canal par lequel ce mot de passe sort hors DEBUG : la vue
    ne le renvoie pas dans sa réponse. Il n'est jamais écrit dans les journaux
    (send_transactional_email ne journalise que le gabarit et l'adresse).
    """
    return send_transactional_email(
        'admin_password_reset',
        recipient_email=user.email,
        recipient_name=user.first_name,
        context={'temp_password': temp_password},
    )


def send_warning_email(user, reason: str) -> bool:
    """Prévient l'utilisateur d'un avertissement émis par la modération."""
    return send_transactional_email(
        'account_warning',
        recipient_email=user.email,
        recipient_name=user.first_name,
        context={'reason': reason},
    )


def notify_verification_status(user, approved: bool, reason: str = ''):
    """Notify transporter about verification result."""
    template = 'verification_approved' if approved else 'verification_rejected'
    send_transactional_email(
        template,
        recipient_email=user.email,
        recipient_name=user.first_name,
        context={'reason': reason},
    )


def notify_welcome(user):
    """Send welcome email on registration."""
    send_transactional_email(
        'welcome',
        recipient_email=user.email,
        recipient_name=user.first_name,
        context={'role': getattr(user, 'role', 'CLIENT')},
    )
