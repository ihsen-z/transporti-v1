"""
Cellules de CSV sans danger pour un tableur.

Excel, LibreOffice et Google Sheets exécutent comme une formule toute cellule
qui commence par `=`, `+`, `-` ou `@` (et aussi par une tabulation ou un retour
chariot). Un prénom saisi « =HYPERLINK(...) » à l'inscription s'exécuterait donc
sur le poste de l'administrateur qui ouvre l'export.

Parade recommandée par l'OWASP (« CSV Injection ») : une apostrophe devant la
cellule, qui la fait lire comme du texte.
"""
from typing import Iterable

# Premiers caractères qui déclenchent l'interprétation en formule.
DEBUTS_DE_FORMULE = ('=', '+', '-', '@', '\t', '\r')


def cellule_sure(valeur: object) -> object:
    """
    Neutralise une cellule texte ; laisse les autres types tels quels.

    Seules les chaînes sont touchées : un montant négatif (`-12.5`, nombre)
    reste un nombre, il ne vient pas d'une saisie libre.
    """
    if isinstance(valeur, str) and valeur.startswith(DEBUTS_DE_FORMULE):
        return "'" + valeur
    return valeur


def ligne_sure(cellules: Iterable[object]) -> list[object]:
    """Applique `cellule_sure` à toute une ligne avant `writer.writerow`."""
    return [cellule_sure(cellule) for cellule in cellules]
