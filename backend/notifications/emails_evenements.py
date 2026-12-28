"""
E-mails des événements qui attendent une action ou changent un engagement.

La notification et le push ne suffisent pas : le site n'a pas de push, et une
personne qui ne rouvre pas le site ne saurait jamais qu'on lui a répondu. Le
texte est celui de la notification, déjà écrit en français et en arabe : une
seule source, donc aucun écart entre l'e-mail et l'écran.
"""
import logging
from concurrent.futures import ThreadPoolExecutor

from django.conf import settings
from django.core.mail import send_mail

from users.langue import langue_de

logger = logging.getLogger('transporti')

# Clés `metadata.i18n` qui partent aussi par e-mail. Les étapes de suivi, les
# messages et les avis n'y sont pas : trop d'e-mails, et rien à décider.
EVENEMENTS_PAR_EMAIL = frozenset({
    'REQUEST_RECEIVED', 'REQUEST_COUNTERED', 'REQUEST_REJECTED', 'REQUEST_TAKEN',
    'REQUEST_ACCEPTED_COD', 'REQUEST_ACCEPTED_DIGITAL', 'COUNTER_ACCEPTED',
    'TRIP_WITHDRAWN', 'TRIP_CANCELLED_BY_ADMIN', 'TRIP_CHANGED',
    'JOB_CANCELLED_BY_CLIENT', 'JOB_CANCELLED_BY_TRANSPORTER',
    'JOB_CANCELLED_BY_ADMIN', 'JOB_CANCELLED_BY_ADMIN_NUMBER',
    'CORRIDOR_TRIP_PUBLISHED',
    'VERIFICATION_APPROVED', 'VERIFICATION_REJECTED',
})

# Deux envois à la fois au plus : publier un trajet suivi par cinquante clients
# ne doit ni ouvrir cinquante connexions, ni faire attendre le transporteur.
# Les fils ne touchent pas à la base : tout est composé avant.
_facteur = ThreadPoolExecutor(max_workers=2, thread_name_prefix='email')


def _accepte_les_emails(user) -> bool:
    from users.models import NotificationPreference
    pref = NotificationPreference.objects.filter(user=user).first()
    return pref is None or pref.email_enabled


def _lien(metadata: dict) -> str:
    base = getattr(settings, 'FRONTEND_URL', 'http://localhost:3000').rstrip('/')
    if str(metadata.get('i18n', '')).startswith('VERIFICATION_'):
        return f'{base}/documents'
    job_id = metadata.get('job_id')
    # Tous ces événements portent sur un trajet retour, sauf l'annulation d'une
    # demande classique : /trajets/<id> redirige alors vers la bonne page.
    return f'{base}/trajets/{job_id}' if job_id else base


def _envoyer(cle: str, adresse: str, sujet: str, brut: str, html: str) -> None:
    try:
        send_mail(
            subject=sujet, message=brut, from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[adresse], html_message=html, fail_silently=False,
        )
        logger.info('EMAIL_SENT: template=%s', cle)
    except Exception as exc:
        # Type seul : le texte de l'exception porte l'adresse du destinataire.
        logger.error('EMAIL_FAILED: template=%s, error=%s', cle, type(exc).__name__)


def envoyer_email_evenement(user, titre: str, message: str, metadata: dict) -> None:
    """Envoie l'e-mail d'une notification, si l'événement en mérite un.

    Ne lève jamais d'exception : l'action a déjà eu lieu.
    """
    from .email_gabarit import mettre_en_page
    from .traduction import texte_du_push

    cle = str(metadata.get('i18n') or '')
    if cle not in EVENEMENTS_PAR_EMAIL or not user.email or not user.is_active:
        return
    try:
        if not _accepte_les_emails(user):
            return
        titre, message = texte_du_push(user, titre, message, metadata)
        # Un sujet tient sur une ligne : un retour à la ligne serait refusé.
        sujet = ' '.join(f'{titre} — Transporti'.split())
        brut, html = mettre_en_page(langue_de(user), message, {
            'recipient_name': user.first_name,
            'platform_url': _lien(metadata),
            'support_email': getattr(settings, 'SUPPORT_EMAIL', ''),
        }, liens=False)
        if settings.EMAILS_EN_ARRIERE_PLAN:
            _facteur.submit(_envoyer, cle, user.email, sujet, brut, html)
        else:
            _envoyer(cle, user.email, sujet, brut, html)
    except Exception as exc:
        logger.error('EMAIL_FAILED: template=%s, error=%s', cle, type(exc).__name__)
