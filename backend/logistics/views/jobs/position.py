"""Partage de la position approximative pendant une mission."""
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from users.permissions import RequireRole

from ...models import JobPosition, TransportJob
from ...participants import get_job_client, get_job_transporter
from ...position import parse_coordinates
from ...position_sharing import (
    create_request, next_request_at, position_state, record_position,
    too_soon_to_share,
)

# Une seule réponse pour « n'existe pas » et « n'est pas à vous » : l'erreur ne
# dit pas si la mission d'un autre existe.
NOT_YOURS = {'error': 'Mission introuvable.'}
NOT_RUNNING = {'error': 'La mission n\'est pas en cours.', 'code': 'NOT_IN_PROGRESS'}


class JobPositionView(APIView):
    """
    POST /api/jobs/{id}/position/
    Body: { "lat": 35.82, "lng": 10.63 }
    Le transporteur assigné partage sa position. Le serveur n'en garde qu'un
    résumé flou (région, distance arrondie) : voir `logistics/position.py`.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('TRANSPORTER')]

    def post(self, request, job_id):
        job = get_object_or_404(TransportJob, id=job_id)
        transporter = get_job_transporter(job)
        if transporter is None or transporter.id != request.user.id:
            return Response(NOT_YOURS, status=status.HTTP_404_NOT_FOUND)
        if job.status != TransportJob.Status.IN_PROGRESS:
            return Response(NOT_RUNNING, status=status.HTTP_400_BAD_REQUEST)

        coords = parse_coordinates(request.data.get('lat'), request.data.get('lng'))
        if coords is None:
            return Response(
                {'error': 'Position illisible. Vérifiez que le GPS est activé.',
                 'code': 'INVALID_POSITION'},
                status=status.HTTP_400_BAD_REQUEST)
        if too_soon_to_share(job):
            return Response(
                {'error': 'Position déjà partagée il y a un instant.',
                 'code': 'TOO_SOON'},
                status=status.HTTP_429_TOO_MANY_REQUESTS)

        record_position(job, request.user, *coords, source=JobPosition.Source.MANUAL)
        return Response({'position': position_state(job)}, status=status.HTTP_201_CREATED)


class JobPositionRequestView(APIView):
    """
    POST /api/jobs/{id}/position/request/
    Le client engagé demande où en est le transporteur. Une fois par quart
    d'heure : le transporteur conduit.
    """
    permission_classes = [IsAuthenticated, RequireRole.for_roles('CLIENT')]

    def post(self, request, job_id):
        job = get_object_or_404(TransportJob, id=job_id)
        client = get_job_client(job)
        if client is None or client.id != request.user.id:
            return Response(NOT_YOURS, status=status.HTTP_404_NOT_FOUND)
        if job.status != TransportJob.Status.IN_PROGRESS:
            return Response(NOT_RUNNING, status=status.HTTP_400_BAD_REQUEST)

        if next_request_at(job) is not None:
            return Response(
                {'error': 'Demande déjà envoyée. Réessayez dans quelques minutes.',
                 'code': 'TOO_SOON', 'position': position_state(job)},
                status=status.HTTP_429_TOO_MANY_REQUESTS)

        create_request(job, request.user)
        return Response({'position': position_state(job)}, status=status.HTTP_201_CREATED)
