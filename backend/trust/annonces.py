"""Prévenir le transporteur du résultat de sa vérification."""
from functools import partial

from django.db import transaction

from users.langue import ARABE, langue_de

# Noms des pièces pour le motif d'un refus : les libellés du modèle sont en
# anglais, à l'usage de l'administration. Recto et verso ne se distinguent pas
# ici ; l'écran « Mes documents » montre la pièce exacte.
_PIECES = {
    'CIN': ("Carte d'identité", 'بطاقة التعريف'),
    'LICENSE': ('Permis de conduire', 'رخصة السياقة'),
    'CARTE_GRISE': ('Carte grise', 'البطاقة الرمادية'),
    'INSURANCE': ("Attestation d'assurance", 'شهادة التأمين'),
    'SELFIE': ("Photo avec la pièce d'identité", 'تصويرة مع بطاقة التعريف'),
}


def annoncer_verification(user, approved: bool, reason: str = '') -> None:
    """Notification, push et e-mail, une fois la décision enregistrée.

    À appeler depuis chaque route qui valide ou refuse un dossier : celle que
    l'écran d'administration utilise, pièce par pièce, ne prévenait personne.
    """
    from notifications.services import notify_verification_result
    transaction.on_commit(partial(
        notify_verification_result, user, approved=approved, reason=reason,
    ))


def annoncer_refus_de_piece(document, reason: str) -> None:
    """Refus d'une seule pièce : le motif dit laquelle refaire."""
    user = document.profile.user
    famille = document.document_type.removesuffix('_FRONT').removesuffix('_BACK')
    fr, ar = _PIECES.get(famille, ('Document', 'وثيقة'))
    nom = ar if langue_de(user) == ARABE else fr
    annoncer_verification(user, approved=False, reason=f'{nom} : {reason}')
