"""Modifier un trajet retour publié : la distance suit le parcours."""
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from logistics.models import TransportJob
from logistics.routing import RouteResult
from .aides_kyc import verify_transporter


class EditionTrajetRetourTests(APITestCase):
    def setUp(self):
        transporteur = get_user_model().objects.create_user(
            username='edit_t', email='editt@test.tn', password='SecurePass123!',
            role='TRANSPORTER')
        verify_transporter(transporteur)
        self.trajet = TransportJob.objects.create(
            owner=transporteur, status='PUBLISHED', job_type='TRANSPORT',
            is_return_trip=True, pickup_address='Centre Sfax', pickup_governorate='Sfax',
            pickup_lat=Decimal('34.74'), pickup_lng=Decimal('10.76'),
            dropoff_address='Centre Tunis', dropoff_governorate='Tunis',
            distance_km=Decimal('270.0'), route_polyline='ancien',
            scheduled_time=timezone.now() + timedelta(days=2))
        self.client.force_authenticate(transporteur)

    def _modifier(self, **champs):
        reponse = self.client.patch(
            f'/api/v1/jobs/{self.trajet.id}/return-trip/', champs, format='json')
        self.assertEqual(reponse.status_code, 200, reponse.data)
        self.trajet.refresh_from_db()

    def test_un_nouveau_depart_recalcule_la_distance_et_le_trace(self):
        with patch('logistics.routing.fetch_route',
                   side_effect=[None, RouteResult('nouveau', 142.5)]):
            self._modifier(pickup_governorate='Sousse')
        self.assertEqual(float(self.trajet.distance_km), 142.5)
        self.assertEqual(self.trajet.route_polyline, 'nouveau')
        self.assertIsNone(self.trajet.pickup_lat)
        self.assertEqual(TransportJob.objects.count(), 1)

    def test_une_autre_modification_ne_touche_pas_au_parcours(self):
        with patch('logistics.routing.fetch_route') as routeur:
            self._modifier(description='Bâché', pickup_governorate='Sfax')
        routeur.assert_not_called()
        self.assertEqual(self.trajet.route_polyline, 'ancien')
        self.assertIsNotNone(self.trajet.pickup_lat)
