"""
Mise en forme commune des messages automatiques de la messagerie.

Chaque message automatique porte un CODE (traduit par les applications) et un
texte français de repli. Ce module tient ce que plusieurs appelants partagent :
le montant lisible et le libellé du mode de paiement, pour qu'aucun ne récrive
« 170.00 TND (COD) » à sa façon.
"""
from decimal import Decimal, InvalidOperation


def montant_lisible(valeur) -> str:
    """« 170 » pour 170.00, « 12,5 » pour 12.50 : sans zéros inutiles."""
    try:
        nombre = Decimal(str(valeur)).normalize()
    except (InvalidOperation, ValueError):
        return str(valeur)
    # `normalize` rend 1.7E+2 pour 170 : `f` force l'écriture décimale.
    return format(nombre, 'f').replace('.', ',')


def libelle_paiement(methode: str) -> str:
    """Mode de paiement en clair, jamais le sigle interne."""
    return 'paiement en ligne' if methode == 'DIGITAL' else 'en espèces à la livraison'


def etape_suivante(methode: str) -> str:
    """Ce qui doit se passer ensuite, selon le mode de paiement."""
    if methode == 'DIGITAL':
        return "Prochaine étape : le client procède au paiement sécurisé pour démarrer la mission."
    return "Prochaine étape : le transporteur confirme le démarrage (paiement en espèces à la livraison)."
