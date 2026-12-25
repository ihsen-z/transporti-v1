"""
Position approximative du transporteur pendant une mission.

Le principe, en une phrase : le téléphone du transporteur envoie sa position
exacte, le serveur n'en garde qu'un résumé flou, et jette le reste.

Ce résumé tient en trois valeurs, jamais des coordonnées :

* ``region``       — le chef-lieu de gouvernorat le plus proche (« Sousse ») ;
* ``remaining_km`` — la distance qui reste, arrondie à 5 km ;
* ``progress_pct`` — l'avancement du trajet, arrondi à 5 %.

Pourquoi ne rien stocker de précis. Le client connaît déjà les deux adresses
de la mission : une distance au mètre près lui donnerait, avec elles, la
position exacte du transporteur. Arrondie à 5 km, elle répond à la seule
question utile (« est-il encore loin ? ») sans permettre de le situer.

Ce module ne fait que du calcul : aucune écriture en base, aucune requête.
"""
from __future__ import annotations

from typing import NamedTuple, Optional

from .pricing import GOVERNORATE_CENTROIDS, ROAD_FACTOR, haversine_distance

# Les 24 chefs-lieux, sous le code que le site et l'application savent déjà
# traduire (`nomVille` côté mobile). Mêmes codes que
# mobile/src/features/trips/data/governorates.ts.
REGIONS: tuple[tuple[str, float, float], ...] = (
    ('Tunis', 36.8065, 10.1815), ('Ariana', 36.8625, 10.1956),
    ('Ben Arous', 36.7533, 10.2189), ('Manouba', 36.8101, 10.0956),
    ('Nabeul', 36.4513, 10.7357), ('Zaghouan', 36.4029, 10.1429),
    ('Bizerte', 37.2744, 9.8739), ('Béja', 36.7256, 9.1817),
    ('Jendouba', 36.5011, 8.7803), ('Le Kef', 36.1742, 8.7049),
    ('Siliana', 36.0849, 9.3708), ('Sousse', 35.8254, 10.636),
    ('Monastir', 35.778, 10.8262), ('Mahdia', 35.5047, 11.0622),
    ('Sfax', 34.7406, 10.7603), ('Kairouan', 35.6781, 10.0963),
    ('Kasserine', 35.1676, 8.8365), ('Sidi Bouzid', 35.0382, 9.4849),
    ('Gabès', 33.8815, 10.0982), ('Médenine', 33.3549, 10.5055),
    ('Tataouine', 32.9297, 10.4518), ('Gafsa', 34.425, 8.7842),
    ('Tozeur', 33.9197, 8.1335), ('Kébili', 33.705, 8.969),
)

# Une position hors de ce cadre (la Tunisie, avec de la marge) est refusée :
# c'est un GPS déréglé ou une position simulée, pas un trajet.
LAT_MIN, LAT_MAX = 30.0, 38.0
LNG_MIN, LNG_MAX = 7.0, 12.0

# Le pas du flou. 5 km : assez pour répondre « encore loin ? », trop peu
# précis pour situer quelqu'un.
KM_STEP = 5
PCT_STEP = 5

# Étape du trajet à laquelle la position se rapporte.
LEG_TO_PICKUP = 'TO_PICKUP'    # il va chercher la marchandise
LEG_TO_DROPOFF = 'TO_DROPOFF'  # il roule vers la livraison


class ApproxPosition(NamedTuple):
    region: str
    leg: str
    remaining_km: Optional[int]
    progress_pct: Optional[int]


def parse_coordinates(raw_lat, raw_lng) -> Optional[tuple[float, float]]:
    """Deux nombres dans le cadre de la Tunisie, ou None."""
    try:
        lat, lng = float(raw_lat), float(raw_lng)
    except (TypeError, ValueError):
        return None
    if not (LAT_MIN <= lat <= LAT_MAX and LNG_MIN <= lng <= LNG_MAX):
        return None
    return lat, lng


def nearest_region(lat: float, lng: float) -> str:
    """Le chef-lieu le plus proche, à vol d'oiseau."""
    return min(REGIONS, key=lambda r: haversine_distance(lat, lng, r[1], r[2]))[0]


def _round_to_step(value: float, step: int) -> int:
    return int(round(value / step) * step)


def _endpoint(lat, lng, governorate: str) -> Optional[tuple[float, float]]:
    """Un bout du trajet : ses coordonnées, sinon le chef-lieu du gouvernorat.

    Un trajet retour publié par corridor n'a pas d'adresse précise.
    """
    if lat is not None and lng is not None:
        return float(lat), float(lng)
    return GOVERNORATE_CENTROIDS.get((governorate or '').strip().lower())


def _road_factor(job, pickup, dropoff) -> float:
    """Rapport route / vol d'oiseau de CE trajet, pour estimer des km de route.

    La distance routière du trajet est connue (`distance_km`). On applique son
    rapport à ce qui reste à parcourir ; sans elle, le coefficient par défaut.
    """
    straight = haversine_distance(*pickup, *dropoff)
    road = float(job.distance_km) if getattr(job, 'distance_km', None) else 0.0
    if straight < 1 or road <= 0:
        return ROAD_FACTOR
    # Borné : un rapport absurde (adresse mal placée) ne doit pas doubler l'écart.
    return max(1.0, min(road / straight, 2.0))


def approximate(job, lat: float, lng: float, loaded: bool) -> ApproxPosition:
    """Résume une position exacte en valeurs floues, pour la mission ``job``.

    ``loaded`` : la marchandise est-elle déjà à bord ? Avant, le transporteur
    roule vers le chargement et « l'avancement de la livraison » n'a pas de
    sens ; on mesure alors la distance au point de chargement.
    """
    region = nearest_region(lat, lng)
    pickup = _endpoint(job.pickup_lat, job.pickup_lng, job.pickup_governorate)
    dropoff = _endpoint(job.dropoff_lat, job.dropoff_lng, job.dropoff_governorate)
    leg = LEG_TO_DROPOFF if loaded else LEG_TO_PICKUP

    target = dropoff if loaded else pickup
    if target is None:
        return ApproxPosition(region, leg, None, None)

    factor = _road_factor(job, pickup, dropoff) if pickup and dropoff else ROAD_FACTOR
    remaining = _round_to_step(haversine_distance(lat, lng, *target) * factor, KM_STEP)

    progress = None
    if loaded and pickup is not None:
        done = haversine_distance(*pickup, lat, lng)
        left = haversine_distance(lat, lng, *dropoff)
        if done + left > 0:
            progress = _round_to_step(100 * done / (done + left), PCT_STEP)
    elif not loaded:
        progress = 0  # rien n'est encore chargé : le trajet n'a pas commencé
    return ApproxPosition(region, leg, remaining, progress)
