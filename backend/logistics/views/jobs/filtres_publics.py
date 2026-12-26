"""
Filtres de la liste publique des trajets (GET /api/jobs/public/).

Trois paramètres facultatifs : la recherche (?q=), la fourchette de prix
(?min_price= / ?max_price=) et le tri (?sort_by=).

Ces filtres visaient auparavant des champs qui n'existent pas sur TransportJob
(`title`, `budget_min`, `budget_max`) : chaque appel renvoyait une erreur 500.
Les vrais champs sont `description`, `price_tnd_min` et `price_tnd_max`.
"""
from decimal import Decimal, InvalidOperation

from django.db import connection
from django.db.models import F, Q
from django.db.models.functions import Coalesce


def _lire_prix(valeur):
    """Convertit un paramètre d'URL en Decimal, ou None s'il est inutilisable.

    Un prix illisible est ignoré plutôt que refusé : la liste reste affichée.
    `NaN` et `Infinity` sont des Decimal valides mais pas des prix.
    """
    if not valeur:
        return None
    try:
        prix = Decimal(str(valeur).strip())
    except (InvalidOperation, ValueError, TypeError):
        return None
    if not prix.is_finite() or prix < 0:
        return None
    return prix


def appliquer_recherche(queryset, texte):
    """Filtre sur le texte saisi (?q=).

    On cherche dans la description et les gouvernorats, jamais dans l'adresse :
    chercher un nom de rue permettrait de retrouver une adresse masquée.
    """
    texte = (texte or '').strip()
    if not texte:
        return queryset

    if connection.vendor == 'postgresql':
        # Recherche plein texte de PostgreSQL (production), triée par pertinence.
        from django.contrib.postgres.search import (
            SearchQuery, SearchRank, SearchVector,
        )
        vecteur = (
            SearchVector('description', weight='A', config='french')
            + SearchVector('pickup_governorate', weight='B', config='french')
            + SearchVector('dropoff_governorate', weight='B', config='french')
        )
        requete = SearchQuery(texte, config='french')
        return queryset.annotate(
            search_rank=SearchRank(vecteur, requete)
        ).filter(search_rank__gte=0.01).order_by('-search_rank', '-created_at')

    # SQLite (développement et tests locaux) : simple « contient ».
    return queryset.filter(
        Q(description__icontains=texte)
        | Q(pickup_governorate__icontains=texte)
        | Q(dropoff_governorate__icontains=texte)
    )


def appliquer_prix(queryset, prix_min, prix_max):
    """Garde les trajets dont la fourchette de prix croise celle demandée.

    Un trajet annonce `price_tnd_min` et parfois `price_tnd_max`. Sans maximum,
    le minimum sert des deux côtés. Un trajet sans prix annoncé est écarté dès
    qu'un filtre de prix est posé : on ne peut pas dire qu'il le respecte.
    """
    prix_min = _lire_prix(prix_min)
    prix_max = _lire_prix(prix_max)
    if prix_min is None and prix_max is None:
        return queryset

    queryset = queryset.annotate(
        prix_haut=Coalesce('price_tnd_max', 'price_tnd_min'),
    )
    if prix_min is not None:
        queryset = queryset.filter(prix_haut__gte=prix_min)
    if prix_max is not None:
        queryset = queryset.filter(price_tnd_min__lte=prix_max)
    return queryset


def appliquer_tri(queryset, tri):
    """Tri demandé (?sort_by=). Valeur inconnue : l'ordre déjà posé est gardé.

    Les trajets sans prix passent en dernier dans les deux tris de prix.
    """
    if tri == 'price_asc':
        return queryset.order_by(
            F('price_tnd_min').asc(nulls_last=True), '-created_at',
        )
    if tri == 'price_desc':
        return queryset.order_by(
            Coalesce('price_tnd_max', 'price_tnd_min').desc(nulls_last=True),
            '-created_at',
        )
    if tri == 'closest_date':
        return queryset.order_by('scheduled_time', '-created_at')
    return queryset
