"""Ce qu'une clôture de compte retire de la plateforme.

Deux besoins distincts, tous deux annoncés à l'utilisateur :
  * rien ne doit plus attendre une réponse d'une personne partie ;
  * rien de ce qui l'identifie ne doit rester (page Confidentialité, §7).
"""
from __future__ import annotations

from django.db import transaction


def retirer_engagements_ouverts(user) -> None:
    """Ferme les annonces, offres et demandes encore en attente.

    Les missions engagées n'arrivent jamais ici : elles bloquent la clôture
    (voir `verifier_cloture_possible`).
    """
    from logistics.cancellation import refuser_demandes_en_attente
    from logistics.models import JobEvent, Offer, ReturnTripRequest, TransportJob
    from messaging.models import Conversation
    from notifications.services import notify_offer_rejected

    annonces = TransportJob.objects.filter(
        owner=user,
        status__in=[TransportJob.Status.DRAFT, TransportJob.Status.PUBLISHED],
    )
    for job in annonces:
        refuser_demandes_en_attente(
            job,
            response_message='Le transporteur a retiré ce trajet.',
            title='Trajet retiré',
            message='Le transporteur a retiré le trajet retour sur lequel vous aviez une demande.',
            i18n='TRIP_WITHDRAWN',
        )
        offres = list(
            job.offers.filter(status=Offer.Status.PENDING).select_related('transporter')
        )
        job.offers.filter(id__in=[o.id for o in offres]).update(status=Offer.Status.EXPIRED)
        for offre in offres:
            notify_offer_rejected(offre)

        job.status = TransportJob.Status.CANCELLED
        job.save()
        # Même trace que l'annulation par le client (JobCancelView). Le retrait
        # d'un trajet par son transporteur, lui, n'en laisse pas.
        if not job.is_return_trip:
            JobEvent.objects.create(job=job, event='CANCELLED_BY_CLIENT', actor=user)
        for conversation in Conversation.objects.filter(job=job):
            conversation.lock()

    Offer.objects.filter(
        transporter=user, status=Offer.Status.PENDING,
    ).update(status=Offer.Status.WITHDRAWN)
    ReturnTripRequest.objects.filter(
        client=user,
        status__in=[ReturnTripRequest.Status.PENDING, ReturnTripRequest.Status.COUNTERED],
    ).update(status=ReturnTripRequest.Status.CANCELLED)


def effacer_donnees_personnelles(user) -> None:
    """Efface ce qui identifie l'utilisateur sans porter de fait comptable."""
    from logistics.models import CorridorAlert, FavoriteTransporter, SavedAddress
    from notifications.models import DeviceToken

    profil = getattr(user, 'profile', None)
    if profil is not None:
        photo = profil.avatar
        profil.avatar = None
        profil.avatar_url = ''
        profil.full_name = ''
        profil.bio = ''
        profil.address_summary = ''
        profil.save(update_fields=[
            'avatar', 'avatar_url', 'full_name', 'bio', 'address_summary',
        ])
        if photo:
            # Le fichier n'est supprimé qu'une fois la clôture enregistrée : une
            # annulation de la transaction ne le ferait pas revenir.
            stockage, nom = photo.storage, photo.name
            transaction.on_commit(lambda: stockage.delete(nom), robust=True)

    # Sans jeton d'appareil, plus aucune notification ne part vers ses téléphones.
    DeviceToken.objects.filter(user=user).delete()
    SavedAddress.objects.filter(user=user).delete()
    CorridorAlert.objects.filter(client=user).delete()
    FavoriteTransporter.objects.filter(client=user).delete()
    # Un compte fermé ne peut plus être contacté : il quitte aussi les favoris des autres.
    FavoriteTransporter.objects.filter(transporter=user).delete()
