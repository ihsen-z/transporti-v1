"""Numéros de téléphone : une seule règle pour l'inscription et le profil."""
import re

from django.contrib.auth import get_user_model
from rest_framework import serializers

_SEPARATEURS = re.compile(r'[\s.\-()\u200e\u200f]')
# 8 chiffres en Tunisie, 15 au plus à l'international (norme E.164).
_NUMERO = re.compile(r'^\+?[0-9]{8,15}$')
_INDICATIF_TUNISIE = re.compile(r'^(?:\+216|00216|216)(?=[0-9]{8}$)')

TELEPHONE_INVALIDE = "Numéro de téléphone invalide. Exemple : +216 20 123 456."
TELEPHONE_PRIS = "Ce numéro de téléphone est déjà utilisé."


def _ecritures(numero: str) -> list[str]:
    """Les façons d'écrire un même numéro tunisien, avec ou sans indicatif."""
    local = _INDICATIF_TUNISIE.sub('', numero)
    if re.fullmatch(r'[0-9]{8}', local):
        return [local, f'+216{local}', f'00216{local}', f'216{local}']
    return [numero]


def valider_telephone(valeur: str | None, compte=None) -> str | None:
    """
    Numéro nettoyé de ses espaces, ou ValidationError.

    `compte` : la personne qui modifie son profil. Son propre numéro n'est pas
    « déjà pris », et un ancien numéro mal écrit ne bloque pas le reste du
    formulaire tant qu'elle n'y touche pas.
    """
    if not valeur:
        return None
    if compte is not None and valeur == compte.phone:
        return valeur
    numero = _SEPARATEURS.sub('', valeur)
    if not _NUMERO.fullmatch(numero):
        raise serializers.ValidationError(TELEPHONE_INVALIDE, code='phone_invalid')
    pris = get_user_model().objects.filter(phone__in=_ecritures(numero))
    if compte is not None:
        pris = pris.exclude(pk=compte.pk)
    if pris.exists():
        raise serializers.ValidationError(TELEPHONE_PRIS, code='phone_taken')
    return numero
