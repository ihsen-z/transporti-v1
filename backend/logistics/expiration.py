"""Un trajet dont l'heure de départ est passée ne s'engage plus."""
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response


def refus_si_expire(job) -> Response | None:
    """Réponse 400 si le départ est passé, sinon None.

    Le contrôle ne se faisait qu'à l'envoi d'une demande : une demande restée
    sans réponse pouvait être acceptée après le départ du camion.
    """
    if job.scheduled_time and job.scheduled_time < timezone.now():
        return Response(
            {'error': 'Ce trajet retour est expiré.', 'code': 'TRIP_EXPIRED'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    return None
