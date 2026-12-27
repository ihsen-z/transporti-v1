"""
Suites d'un changement de statut forcé par l'administration.

Forcer un statut ne doit pas laisser la mission dans un état que le parcours
normal ne produit jamais. Deux cas le faisaient :
- forcer « livrée » sur une course en espèces n'inscrivait aucune commission ;
- remettre une mission « publiée » gardait l'offre acceptée, la demande
  acceptée et le contrat : la mission semblait libre mais ne l'était pas.

À appeler dans la même transaction que le changement de statut.
"""
import logging

from .models import Offer, ReturnTripRequest, TransportJob

logger = logging.getLogger('transporti')

# Statuts où une mission peut de nouveau être réservée.
STATUTS_LIBRES = (TransportJob.Status.PUBLISHED, TransportJob.Status.DRAFT)


def inscrire_commission_si_especes(job) -> bool:
    """Inscrit la dette de commission d'une course en espèces forcée « livrée ».

    Renvoie True si une dette a été créée. Ne fait rien pour un paiement en
    ligne, ni si la dette existe déjà (livraison normale faite juste avant).
    """
    from payments.models import Booking, CommissionLedger
    from payments.services import create_commission_debt_on_cod

    booking = Booking.objects.filter(job=job).select_related('accepted_offer').first()
    if booking is None or booking.payment_method != Booking.PaymentMethod.COD:
        return False
    if booking.accepted_offer is None:
        return False
    if CommissionLedger.objects.filter(job_reference=job).exists():
        return False
    create_commission_debt_on_cod(job, booking.accepted_offer)
    return True


def liberer_engagement(job, motif: str) -> None:
    """Défait une réservation : la mission redevient réellement libre.

    Même nettoyage que les annulations faites par le client ou le
    transporteur : séquestre remboursé par le service prévu, offre acceptée
    retirée, demande acceptée annulée, contrat supprimé.
    """
    from payments.models import Booking
    from payments.services import refund_escrow

    refund_escrow(job, reason=f"Décision de l'administration : {motif}")
    job.offers.filter(status=Offer.Status.ACCEPTED).update(status=Offer.Status.WITHDRAWN)
    job.trip_requests.filter(status=ReturnTripRequest.Status.ACCEPTED).update(
        status=ReturnTripRequest.Status.CANCELLED,
        response_message=f"Annulée par l'équipe Transporti : {motif}"[:500],
    )
    Booking.objects.filter(job=job).delete()


def appliquer_suites(job, nouveau_statut: str, motif: str) -> str | None:
    """Applique les suites d'un statut forcé. Renvoie un libellé pour l'audit."""
    if nouveau_statut == TransportJob.Status.COMPLETED:
        if inscrire_commission_si_especes(job):
            logger.info('ADMIN_ACTION: commission_inscrite | job=%s', job.id)
            return 'commission en espèces inscrite'
        return None
    if nouveau_statut in STATUTS_LIBRES:
        liberer_engagement(job, motif)
        return 'réservation défaite'
    return None
