"""
Estimation du prix d'un trajet retour (logistics/pricing_return_trip.py).

Recette du 16/11 : la fourchette d'un trajet retour dépassait le prix d'un
transport dédié et le plafond des courses en espèces.
"""
from django.test import override_settings
from rest_framework.test import APITestCase

from logistics.pricing import GOVERNORATE_CENTROIDS

SANS_LIMITEUR = {'DEFAULT_THROTTLE_CLASSES': [], 'DEFAULT_THROTTLE_RATES': {}}
URL = '/api/jobs/estimate-price/'


def _corps(depart, arrivee, **extra):
    (lat1, lng1), (lat2, lng2) = GOVERNORATE_CENTROIDS[depart], GOVERNORATE_CENTROIDS[arrivee]
    return {'pickup_lat': lat1, 'pickup_lng': lng1, 'dropoff_lat': lat2,
            'dropoff_lng': lng2, 'job_type': 'TRANSPORT', **extra}


@override_settings(REST_FRAMEWORK=SANS_LIMITEUR)
class EstimationTrajetRetourTests(APITestCase):

    @override_settings(PAYMENT_GATEWAY='SANDBOX')
    def test_la_fourchette_reste_sous_le_prix_dedie(self):
        r = self.client.post(URL, _corps('sfax', 'tunis', return_trip=True), format='json')
        self.assertEqual(r.status_code, 200, r.data)
        reference = r.data['dedicated_reference']
        self.assertEqual(reference, r.data['base_calculated'])
        self.assertLess(r.data['max'], reference)
        self.assertLessEqual(r.data['min'], r.data['max'])
        self.assertFalse(r.data['capped_by_cod'])

    @override_settings(PAYMENT_GATEWAY='DISABLED', COD_MAX_AMOUNT=100)
    def test_en_especes_seules_le_plafond_espece_borne_la_fourchette(self):
        r = self.client.post(URL, _corps('sfax', 'tunis', return_trip=True), format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['max'], 100)
        self.assertLessEqual(r.data['min'], 100)
        self.assertTrue(r.data['capped_by_cod'])

    def test_sans_le_drapeau_l_estimation_dediee_ne_change_pas(self):
        r = self.client.post(URL, _corps('sfax', 'tunis'), format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertNotIn('dedicated_reference', r.data)
        self.assertGreater(r.data['max'], r.data['base_calculated'])
