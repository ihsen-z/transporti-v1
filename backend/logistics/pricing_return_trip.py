"""
Fourchette proposée au transporteur qui publie un trajet RETOUR.

Recette du 16/11 : « Estimer le prix » remplissait un trajet retour avec la
fourchette d'un transport DÉDIÉ (0,8 à 1,5 fois le prix typique). Sur
Sfax → Tunis cela donnait 268,83 – 504,06 TND, alors que la carte de recherche
annonce au client « face à 336 TND pour un transport dédié » : le haut de la
fourchette dépassait le prix dédié qu'il est censé battre, et le plafond des
courses en espèces (300 TND) — une demande à ce prix aurait été refusée.

Règle retenue : un trajet retour est un camion qui rentrerait à vide. Son prix
se situe SOUS le prix typique d'un transport dédié (`base_calculated`, la même
référence que celle de l'économie affichée au client) :
    - bas de fourchette  = 50 % de la référence (jamais sous le plancher de la grille) ;
    - haut de fourchette = 80 % de la référence, soit au moins 20 % d'économie ;
    - en mode « espèces seules », les deux bornes sont ramenées au plafond espèces.
"""
from .pricing import estimate_price, get_pricing_grid

PART_BASSE = 0.5
PART_HAUTE = 0.8


def _plafond_especes() -> float | None:
    """Plafond espèces quand le paiement en ligne est coupé, sinon None."""
    from payments.debt import cod_max_amount
    from payments.online import online_payment_enabled

    if online_payment_enabled():
        return None
    return float(cod_max_amount())


def estimate_return_trip_price(
    pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, job_type: str = 'TRANSPORT',
) -> dict:
    """Même contrat que `estimate_price`, avec une fourchette de trajet retour.

    Champs ajoutés :
        - `dedicated_reference` : prix typique d'un transport dédié (TND) ;
        - `capped_by_cod` : vrai si le plafond espèces a raboté la fourchette.
    """
    dedie = estimate_price(pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, job_type)
    if dedie.get('error'):
        return dedie

    reference = float(dedie['base_calculated'])
    haut = reference * PART_HAUTE
    # Plancher de la grille : protège un trajet très court d'un prix dérisoire,
    # sans jamais faire passer le bas au-dessus du haut.
    plancher = float(get_pricing_grid(job_type)['min_price'])
    bas = min(max(reference * PART_BASSE, plancher), haut)

    plafond = _plafond_especes()
    rabote = plafond is not None and haut > plafond
    if rabote:
        haut = plafond
        bas = min(bas, haut)

    return {
        **dedie,
        'min': round(bas, 2),
        'max': round(haut, 2),
        'dedicated_reference': round(reference, 2),
        'capped_by_cod': rabote,
    }


__all__ = ['estimate_return_trip_price', 'PART_BASSE', 'PART_HAUTE']
