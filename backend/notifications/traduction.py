"""
Texte d'un push dans la langue de la personne.

La notification en base garde son texte français et sa clé (`metadata.i18n`) :
l'application la récrit elle-même dans la langue de l'écran. Un push, lui,
s'affiche sans l'application : c'est donc au serveur de l'écrire.

`textes_ar.json` est la copie des textes de l'application mobile. Le test
mobile `texteNotificationServeur.test.ts` échoue si les deux divergent.
"""
import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

from messaging.system_messages import montant_lisible
from users.langue import ARABE, langue_de

_VARIABLE = re.compile(r'\{\{(\w+)\}\}')
_LETTRE_ARABE = re.compile(r'[\u0600-\u06FF]')
_COMMENCE_EN_LATIN = re.compile(r'^[^\w]*[A-Za-zÀ-ÿ]')
# Marque invisible droite-à-gauche : sans elle, le téléphone pose de gauche à
# droite une phrase arabe qui commence par un prénom latin.
_DROITE_A_GAUCHE = '\u200F'


@lru_cache(maxsize=1)
def _textes() -> dict:
    chemin = Path(__file__).with_name('textes_ar.json')
    return json.loads(chemin.read_text(encoding='utf-8'))


def _cle_ville(nom: str) -> str:
    """« Le Kef », « Kef » et « Kébili », « Kebili » désignent la même ville."""
    sans_accent = unicodedata.normalize('NFKD', nom).encode('ascii', 'ignore').decode()
    return re.sub(r'^le ', '', sans_accent.strip().lower())


@lru_cache(maxsize=1)
def _villes() -> dict:
    return {_cle_ville(fr): ar for fr, ar in _textes()['gouvernorats'].items()}


def nom_ville(nom: str) -> str:
    """Nom arabe d'un gouvernorat ; une valeur inconnue est rendue telle quelle."""
    return _villes().get(_cle_ville(nom), nom)


def _ancrer(texte: str) -> str:
    return '\n'.join(
        _DROITE_A_GAUCHE + ligne
        if _LETTRE_ARABE.search(ligne) and _COMMENCE_EN_LATIN.match(ligne) else ligne
        for ligne in texte.split('\n')
    )


def traduire_en_arabe(titre: str, message: str, metadata: dict) -> tuple[str, str]:
    """
    (titre, corps) en arabe, ou les textes reçus quand la clé manque.

    Mêmes règles que `texteNotification.ts` dans l'application.
    """
    textes = _textes()['notif_texts']
    modele = textes.get(str(metadata.get('i18n') or ''))
    if not isinstance(modele, dict):  # clé absente, ou « note » (une simple phrase)
        return titre, message

    def texte(cle):
        valeur = metadata.get(cle)
        return '' if valeur is None else str(valeur)

    valeurs = {
        'name': texte('name'),
        'amount': montant_lisible(metadata['amount']) if texte('amount') else '—',
        'from': nom_ville(texte('from')),
        'to': nom_ville(texte('to')),
        'job': texte('job_id'),
        'resolution': texte('resolution'),
    }

    def remplir(phrase, variables):
        return _VARIABLE.sub(lambda m: variables.get(m.group(1), ''), phrase)

    corps = message  # sans corps traduit, le corps EST une donnée (message reçu)
    if modele.get('body'):
        corps = remplir(modele['body'], valeurs)
        note = texte('note').strip()
        if note:
            corps = f"{corps} {remplir(textes['note'], {'note': note})}"
    return _ancrer(remplir(modele['title'], valeurs)), _ancrer(corps)


def texte_du_push(user, titre: str, message: str, metadata: dict | None) -> tuple[str, str]:
    if langue_de(user) != ARABE:
        return titre, message
    return traduire_en_arabe(titre, message, metadata or {})
