"""
Langue dans laquelle écrire à une personne (push, e-mails).

Les applications tiennent `Profile.language_pref` à jour quand la langue de
l'écran change. Sans profil ou en cas de souci, on écrit en français.
"""
import logging

logger = logging.getLogger('transporti')

FRANCAIS = 'fr'
ARABE = 'ar'
LANGUES = (FRANCAIS, ARABE)


def _langue_du_profil(**filtre) -> str:
    try:
        from .models import Profile
        langue = Profile.objects.filter(**filtre).values_list('language_pref', flat=True).first()
    except Exception as exc:
        logger.error(
            'LANGUAGE_LOOKUP_FAILED: filtre=%s error=%s', ','.join(filtre), type(exc).__name__,
        )
        # Une langue introuvable ne doit jamais empêcher un message de partir.
        return FRANCAIS
    return langue if langue in LANGUES else FRANCAIS


def langue_de(user) -> str:
    return _langue_du_profil(user_id=user.id)


def langue_de_l_adresse(email: str) -> str:
    return _langue_du_profil(user__email__iexact=email)
