"""
Ordre des verrous : la mission d'abord, toujours.

Accepter une demande ou une offre modifie aussi les AUTRES demandes ou offres
de la même mission (elles sont refusées). Si chaque requête verrouille d'abord
« sa » demande puis la mission, deux acceptations simultanées se bloquent
l'une l'autre : chacune tient sa demande et attend celle de l'autre.
PostgreSQL en arrête une, qui reçoit une erreur serveur au lieu d'un refus
propre.

Règle : on verrouille la mission en premier. La seconde requête attend alors à
l'entrée, puis relit une mission déjà prise et répond 400.

Ces fonctions s'appellent dans une transaction (`transaction.atomic`).
"""
from django.http import Http404

from .models import CounterOffer, Offer, ReturnTripRequest, TransportJob


def _verrouiller_mission(job_id):
    if job_id is None:
        raise Http404
    return TransportJob.objects.select_for_update().get(id=job_id)


def verrouiller_demande(request_id) -> ReturnTripRequest:
    """Verrouille la mission puis la demande. 404 si la demande n'existe pas."""
    job_id = (
        ReturnTripRequest.objects.filter(id=request_id)
        .values_list('job_id', flat=True).first()
    )
    _verrouiller_mission(job_id)
    # of=('self',) : seule la demande est verrouillée ici, pas les lignes
    # jointes (la mission l'est déjà, le client n'a pas à l'être).
    return (
        ReturnTripRequest.objects.select_for_update(of=('self',))
        .select_related('job', 'client').get(id=request_id)
    )


def verrouiller_offre(offer_id) -> tuple[Offer, TransportJob]:
    """Verrouille la mission puis l'offre. 404 si l'offre n'existe pas."""
    job_id = Offer.objects.filter(id=offer_id).values_list('job_id', flat=True).first()
    job = _verrouiller_mission(job_id)
    return Offer.objects.select_for_update().get(id=offer_id), job


def verrouiller_contre_offre(counter_id) -> tuple[CounterOffer, Offer, TransportJob]:
    """Verrouille la mission, l'offre, puis la contre-offre."""
    ids = (
        CounterOffer.objects.filter(id=counter_id)
        .values_list('offer_id', 'offer__job_id').first()
    )
    if ids is None:
        raise Http404
    offer_id, job_id = ids
    job = _verrouiller_mission(job_id)
    offer = Offer.objects.select_for_update().get(id=offer_id)
    counter = CounterOffer.objects.select_for_update().get(id=counter_id)
    return counter, offer, job
