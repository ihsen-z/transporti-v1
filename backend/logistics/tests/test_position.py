"""
Partage de la position approximative pendant une mission.

Ce que ces tests protègent avant tout : la confidentialité. Aucune coordonnée
du transporteur ne doit être stockée ni renvoyée, seulement un résumé flou.
"""
from datetime import timedelta
from decimal import Decimal

from django.test import SimpleTestCase
from django.utils import timezone

from logistics.models import JobEvent, JobPosition, PositionRequest, TransportJob
from logistics.position import approximate, nearest_region, parse_coordinates
from logistics.tests.test_execution import ExecutionTestBase, User

TUNIS = (36.8065, 10.1815)
SOUSSE = (35.8254, 10.636)
SFAX = (34.7406, 10.7603)


class _Job:
    """Un trajet Tunis -> Sfax, sans base de données."""
    pickup_lat, pickup_lng = TUNIS
    dropoff_lat, dropoff_lng = SFAX
    pickup_governorate, dropoff_governorate = 'Tunis', 'Sfax'
    distance_km = Decimal('270')


class ApproximationTests(SimpleTestCase):
    def test_region_est_le_chef_lieu_le_plus_proche(self):
        self.assertEqual(nearest_region(35.9, 10.55), 'Sousse')

    def test_position_hors_tunisie_refusee(self):
        self.assertIsNone(parse_coordinates(48.85, 2.35))   # Paris
        self.assertIsNone(parse_coordinates('abc', 10))
        self.assertEqual(parse_coordinates('35.8', '10.6'), (35.8, 10.6))

    def test_distance_et_avancement_arrondis(self):
        approx = approximate(_Job, *SOUSSE, loaded=True)
        self.assertEqual(approx.region, 'Sousse')
        self.assertEqual(approx.leg, 'TO_DROPOFF')
        self.assertEqual(approx.remaining_km % 5, 0)
        self.assertEqual(approx.progress_pct % 5, 0)
        self.assertTrue(40 <= approx.progress_pct <= 60)

    def test_deux_positions_voisines_donnent_le_meme_resume(self):
        # 1 km d'écart : le client ne doit voir aucune différence.
        a = approximate(_Job, 35.8254, 10.636, loaded=True)
        b = approximate(_Job, 35.8334, 10.640, loaded=True)
        self.assertEqual(a, b)

    def test_avant_chargement_on_mesure_vers_le_chargement(self):
        approx = approximate(_Job, 36.75, 10.22, loaded=False)
        self.assertEqual(approx.leg, 'TO_PICKUP')
        self.assertEqual(approx.progress_pct, 0)
        self.assertLessEqual(approx.remaining_km, 15)


class PositionSharingTests(ExecutionTestBase):
    def _job(self):
        job = self._in_progress_job()
        TransportJob.objects.filter(id=job.id).update(
            pickup_lat=TUNIS[0], pickup_lng=TUNIS[1],
            dropoff_lat=SFAX[0], dropoff_lng=SFAX[1], distance_km=270)
        job.refresh_from_db()
        return job

    def _share(self, job, lat=SOUSSE[0], lng=SOUSSE[1]):
        return self.client.post(
            f'/api/jobs/{job.id}/position/', {'lat': lat, 'lng': lng}, format='json')

    def test_le_transporteur_partage_et_le_client_voit_un_resume(self):
        job = self._job()
        self._auth(self.transporter)
        r = self._share(job)
        self.assertEqual(r.status_code, 201, r.data)

        self._auth(self.client_user)
        last = self.client.get(f'/api/jobs/{job.id}/').data['position']['last']
        self.assertEqual(last['region'], 'Sousse')
        self.assertEqual(last['source'], 'MANUAL')

    def test_aucune_coordonnee_stockee_ni_renvoyee(self):
        job = self._job()
        self._auth(self.transporter)
        r = self._share(job)
        champs = {f.name for f in JobPosition._meta.get_fields()}
        self.assertFalse(champs & {'lat', 'lng', 'latitude', 'longitude'})
        self.assertNotIn('35.8', str(r.data))
        self.assertNotIn('10.6', str(r.data))

    def test_un_autre_transporteur_ne_peut_pas_partager(self):
        job = self._job()
        autre = User.objects.create_user(
            username='ex_autre', email='autre@test.tn', password='SecurePass123!',
            role='TRANSPORTER')
        self._auth(autre)
        self.assertEqual(self._share(job).status_code, 404)

    def test_refuse_hors_mission_en_cours(self):
        job = self._job()
        TransportJob.objects.filter(id=job.id).update(status='COMPLETED')
        self._auth(self.transporter)
        self.assertEqual(self._share(job).status_code, 400)

    def test_position_illisible_refusee(self):
        job = self._job()
        self._auth(self.transporter)
        self.assertEqual(self._share(job, lat=48.85, lng=2.35).status_code, 400)
        self.assertEqual(job.positions.count(), 0)

    def test_deux_partages_coup_sur_coup_sont_freines(self):
        job = self._job()
        self._auth(self.transporter)
        self._share(job)
        self.assertEqual(self._share(job).status_code, 429)

    def test_la_position_disparait_une_fois_la_mission_finie(self):
        job = self._job()
        self._auth(self.transporter)
        self._share(job)
        TransportJob.objects.filter(id=job.id).update(status='COMPLETED')
        self._auth(self.client_user)
        self.assertIsNone(self.client.get(f'/api/jobs/{job.id}/').data['position'])

    def test_un_jalon_releve_la_position_au_passage(self):
        job = self._job()
        self._auth(self.transporter)
        r = self.client.post(
            f'/api/jobs/{job.id}/events/',
            {'event': 'ARRIVED_PICKUP', 'lat': TUNIS[0], 'lng': TUNIS[1]}, format='json')
        self.assertEqual(r.status_code, 201)
        position = job.positions.get()
        self.assertEqual(position.source, 'MILESTONE')
        self.assertEqual(position.leg, 'TO_PICKUP')

    def test_un_jalon_sans_position_reste_valide(self):
        job = self._job()
        self._auth(self.transporter)
        r = self.client.post(
            f'/api/jobs/{job.id}/events/', {'event': 'ARRIVED_PICKUP'}, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertEqual(job.positions.count(), 0)


class PositionRequestTests(PositionSharingTests):
    def _ask(self, job):
        return self.client.post(f'/api/jobs/{job.id}/position/request/', format='json')

    def test_le_client_demande_puis_le_transporteur_repond(self):
        job = self._job()
        self._auth(self.client_user)
        r = self._ask(job)
        self.assertEqual(r.status_code, 201, r.data)
        self.assertTrue(r.data['position']['request_pending'])

        # Le transporteur est prévenu, avec une clé traduisible.
        notif = self.transporter.notifications.latest('created_at')
        self.assertEqual(notif.metadata['i18n'], 'POSITION_REQUESTED')

        JobEvent.objects.create(job=job, event='ARRIVED_PICKUP', actor=self.transporter)
        JobEvent.objects.create(job=job, event='LOADED', actor=self.transporter)
        self._auth(self.transporter)
        etat = self._share(job).data['position']
        self.assertFalse(etat['request_pending'])
        self.assertEqual(etat['last']['source'], 'REQUEST')
        self.assertIsNotNone(PositionRequest.objects.get(job=job).answered_at)

        notif = self.client_user.notifications.latest('created_at')
        self.assertEqual(notif.metadata['i18n'], 'POSITION_SHARED')
        self.assertEqual(notif.metadata['from'], 'Sousse')

    def test_une_seule_demande_par_quart_d_heure(self):
        job = self._job()
        self._auth(self.client_user)
        self._ask(job)
        r = self._ask(job)
        self.assertEqual(r.status_code, 429)
        self.assertEqual(r.data['code'], 'TOO_SOON')

        PositionRequest.objects.filter(job=job).update(
            created_at=timezone.now() - timedelta(minutes=16))
        self.assertEqual(self._ask(job).status_code, 201)

    def test_un_client_etranger_a_la_mission_ne_peut_pas_demander(self):
        job = self._job()
        intrus = User.objects.create_user(
            username='ex_intrus', email='intrus@test.tn', password='SecurePass123!',
            role='CLIENT')
        self._auth(intrus)
        self.assertEqual(self._ask(job).status_code, 404)
