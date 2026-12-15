"""
Annulation par l'administration : les personnes concernées sont prévenues.

La fenêtre d'administration annonçait « le client et le transporteur seront
notifiés », mais aucune notification ne partait (constaté le 15/12/2026).
"""
from unittest import mock

from django.contrib.auth import get_user_model

from logistics.models import ReturnTripRequest, TransportJob
from notifications.models import Notification

from .test_trip_requests import TripRequestTestBase

User = get_user_model()
MOTIF = 'Véhicule en panne'


class AnnulationAdminTests(TripRequestTestBase):
    def setUp(self):
        super().setUp()
        self.admin = User.objects.create_user(
            username='tr_admin', email='tradmin@test.tn',
            password='SecurePass123!', role='ADMIN', is_staff=True,
        )

    def _trajet_reserve(self):
        """Un trajet retour attribué au premier client."""
        trajet = self._trip()
        demande = self._request(trajet, price='170.00', payment='COD').data['request']['id']
        self._auth(self.transporter)
        r = self.client.post(
            f'/api/trip-requests/{demande}/respond/', {'action': 'accept'}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        Notification.objects.all().delete()
        return trajet

    def _annuler(self, trajet):
        self._auth(self.admin)
        return self.client.post(
            f'/api/admin/jobs/{trajet.id}/cancel/', {'reason': MOTIF}, format='json')

    def _verifier_les_deux_parties(self, trajet):
        recues = Notification.objects.filter(type='JOB_CANCELLED')
        self.assertCountEqual(
            [n.user_id for n in recues], [self.client_user.id, self.transporter.id])
        for n in recues:
            self.assertIn(MOTIF, n.message)
            self.assertEqual(n.metadata['i18n'], 'JOB_CANCELLED_BY_ADMIN')
            self.assertEqual(n.metadata['note'], MOTIF)
            self.assertEqual(n.metadata['job_id'], trajet.id)

    def test_client_et_transporteur_recoivent_le_motif(self):
        trajet = self._trajet_reserve()
        self.assertEqual(self._annuler(trajet).status_code, 200)
        self._verifier_les_deux_parties(trajet)

    def test_sans_gouvernorats_la_mission_est_designee_par_son_numero(self):
        # Vu en recette : « Le transport  →  a été annulé ».
        trajet = self._trajet_reserve()
        TransportJob.objects.filter(id=trajet.id).update(
            pickup_governorate='', dropoff_governorate='')
        self.assertEqual(self._annuler(trajet).status_code, 200)
        notif = Notification.objects.get(user=self.client_user, type='JOB_CANCELLED')
        self.assertIn(f'Le transport n° {trajet.id} a été annulé', notif.message)
        self.assertEqual(notif.metadata['i18n'], 'JOB_CANCELLED_BY_ADMIN_NUMBER')

    def test_forcer_le_statut_annule_previent_aussi(self):
        trajet = self._trajet_reserve()
        self._auth(self.admin)
        r = self.client.patch(
            f'/api/admin/jobs/{trajet.id}/status/',
            {'status': 'CANCELLED', 'reason': MOTIF}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self._verifier_les_deux_parties(trajet)

    def test_forcer_un_autre_statut_n_annonce_pas_d_annulation(self):
        trajet = self._trajet_reserve()
        self._auth(self.admin)
        r = self.client.patch(
            f'/api/admin/jobs/{trajet.id}/status/',
            {'status': 'IN_PROGRESS', 'reason': MOTIF}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertFalse(Notification.objects.filter(type='JOB_CANCELLED').exists())

    def test_la_demande_en_attente_est_fermee_sans_livrer_le_motif(self):
        trajet = self._trip()
        self.assertEqual(self._request(trajet).status_code, 201)
        Notification.objects.all().delete()

        self.assertEqual(self._annuler(trajet).status_code, 200)

        demande = ReturnTripRequest.objects.get(job=trajet)
        self.assertEqual(demande.status, 'REJECTED')
        self.assertNotIn(MOTIF, demande.response_message)
        au_client = Notification.objects.get(user=self.client_user)
        self.assertEqual(au_client.metadata['i18n'], 'TRIP_CANCELLED_BY_ADMIN')
        self.assertNotIn(MOTIF, au_client.message + str(au_client.metadata))
        # Le transporteur, propriétaire du trajet, reçoit bien le motif.
        self.assertIn(MOTIF, Notification.objects.get(user=self.transporter).message)

    def test_une_panne_de_notification_ne_bloque_pas_l_annulation(self):
        trajet = self._trajet_reserve()
        with mock.patch('notifications.services.notify_job_cancelled_by_admin',
                        side_effect=RuntimeError('panne')):
            self.assertEqual(self._annuler(trajet).status_code, 200)
        trajet.refresh_from_db()
        self.assertEqual(trajet.status, TransportJob.Status.CANCELLED)
