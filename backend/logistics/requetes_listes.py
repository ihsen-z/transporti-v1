"""
Requêtes des listes : tout ce qu'une ligne affiche, chargé avec la liste.

Sans ce module, chaque ligne d'une liste de trajets ou d'offres relançait ses
propres requêtes (note moyenne, nombre d'offres, profil de confiance…) : une
page de 20 lignes en coûtait plus de cent. Les valeurs sont ici calculées par
la base, dans la requête de la liste, et posées sur chaque objet sous un nom
commençant par `_`. Les sérialiseurs lisent ces valeurs quand elles existent
et gardent un calcul ligne à ligne pour les appels qui ne passent pas par ici.

Des sous-requêtes plutôt que des jointures : une jointure sur les offres ET
sur les avis multiplierait les lignes entre elles, et le GROUP BY qu'elle
impose se marie mal avec les filtres et les tris de la liste publique.
"""
from django.db.models import (
    Avg, Count, FloatField, IntegerField, OuterRef, Q, Subquery,
)
from django.db.models.functions import Coalesce

from reviews.models import Review

from .models import JobEvent, Offer, TransportJob

# Une mission livrée : l'offre du transporteur a été acceptée et la mission
# est terminée. Même définition que analytics/services/reliability.py et que
# le tableau de bord (logistics/stats.py, indicateur K6).
MISSION_LIVREE = Q(status=Offer.Status.ACCEPTED,
                   job__status=TransportJob.Status.COMPLETED)

ANNULEE_PAR_LE_TRANSPORTEUR = JobEvent.EventType.CANCELLED_BY_TRANSPORTER


def _nombre(queryset, champ_groupe: str):
    """Sous-requête « combien de lignes », 0 quand il n'y en a aucune.

    `order_by()` retire le tri par défaut du modèle, qui casserait le
    regroupement ; `values(champ)` regroupe sur le champ déjà filtré.
    """
    compte = (
        queryset.order_by().values(champ_groupe)
        .annotate(n=Count('pk')).values('n')
    )
    return Coalesce(Subquery(compte, output_field=IntegerField()), 0)


def _note_moyenne(champ_utilisateur: str):
    """Sous-requête « note moyenne reçue », NULL si la personne n'a aucun avis."""
    moyenne = (
        Review.objects.filter(target=OuterRef(champ_utilisateur))
        .order_by().values('target').annotate(m=Avg('rating')).values('m')
    )
    return Subquery(moyenne, output_field=FloatField())


def trajets_pour_liste(queryset):
    """Trajets ou demandes, avec ce que TransportJobListSerializer affiche."""
    return queryset.select_related('owner', 'owner__trust_profile').annotate(
        _offer_count=_nombre(
            Offer.objects.filter(
                job=OuterRef('pk'), status=Offer.Status.PENDING),
            'job',
        ),
        _owner_rating=_note_moyenne('owner_id'),
        _owner_review_count=_nombre(
            Review.objects.filter(target=OuterRef('owner_id')), 'target'),
    )


def offres_pour_liste(queryset):
    """Offres, avec ce que OfferListSerializer affiche du transporteur."""
    du_transporteur = Offer.objects.filter(
        transporter=OuterRef('transporter_id'))
    return queryset.select_related(
        'job', 'job__owner',
        'transporter', 'transporter__trust_profile', 'transporter__profile',
    ).annotate(
        _transporter_rating=_note_moyenne('transporter_id'),
        _transporter_delivered=_nombre(
            du_transporteur.filter(MISSION_LIVREE), 'transporter'),
        _transporter_cancelled=_nombre(
            JobEvent.objects.filter(
                event=ANNULEE_PAR_LE_TRANSPORTEUR,
                actor=OuterRef('transporter_id')),
            'actor',
        ),
        # Missions déjà livrées par ce transporteur à ce même client, hors
        # la mission de l'offre affichée.
        _past_jobs_count=_nombre(
            du_transporteur.filter(
                MISSION_LIVREE, job__owner=OuterRef('job__owner_id'),
            ).exclude(job=OuterRef('job_id')),
            'transporter',
        ),
    )


def missions_du_transporteur(transporteur) -> tuple[int, int]:
    """(livrées, annulées par lui) — calcul direct, pour une offre isolée."""
    livrees = Offer.objects.filter(
        MISSION_LIVREE, transporter=transporteur).count()
    annulees = JobEvent.objects.filter(
        event=ANNULEE_PAR_LE_TRANSPORTEUR, actor=transporteur).count()
    return livrees, annulees


def taux_de_reussite(livrees: int, annulees: int) -> int | None:
    """Part des missions menées à terme, en pourcentage entier.

    Règle K7 du tableau de bord et du profil public du transporteur
    (logistics/stats.py) : livrées / (livrées + annulées par le
    transporteur). Une mission en cours ou annulée par le client ne compte
    pas contre lui. `None` sans historique : jamais un faux 100 %.
    """
    total = livrees + annulees
    return round(livrees / total * 100) if total else None


def missions_deja_faites_ensemble(offre) -> int:
    """Calcul direct de `_past_jobs_count`, pour une offre isolée."""
    return Offer.objects.filter(
        MISSION_LIVREE, transporter=offre.transporter_id,
        job__owner=offre.job.owner_id,
    ).exclude(job=offre.job_id).count()
