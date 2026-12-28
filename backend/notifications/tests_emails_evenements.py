"""E-mails des événements : qui les reçoit, dans quelle langue, et quand non."""
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone

from logistics.models import CorridorAlert
from logistics.tests.test_trip_requests import TripRequestTestBase
from notifications.emails_evenements import envoyer_email_evenement
from users.models import NotificationPreference, Profile

User = get_user_model()


class EmailsDuParcoursTests(TripRequestTestBase):
    """Chaque étape d'une demande écrit à la personne qui doit agir."""

    def _attendre(self, destinataire, texte):
        messages = [m for m in mail.outbox if m.to == [destinataire.email]]
        self.assertEqual(len(messages), 1, [(m.to, m.subject) for m in mail.outbox])
        self.assertIn(texte, messages[0].body)
        mail.outbox = []

    def _demander(self, trajet):
        self._auth(self.client_user)
        reponse = self.client.post(f'/api/jobs/{trajet.id}/requests/', {
            'description': 'Canapé deux places', 'proposed_price': '200',
            'payment_method': 'COD'}, format='json')
        self.assertEqual(reponse.status_code, 201, reponse.data)
        return reponse.data['request']['id']

    def _repondre(self, demande, **corps):
        self._auth(self.transporter)
        reponse = self.client.post(
            f'/api/trip-requests/{demande}/respond/', corps, format='json')
        self.assertEqual(reponse.status_code, 200, reponse.data)

    def test_demande_contre_proposition_accord_annulation(self):
        trajet = self._trip()
        demande = self._demander(trajet)
        self._attendre(self.transporter, 'Cli propose 200 TND')

        self._repondre(demande, action='counter', counter_price='250')
        self._attendre(self.client_user, '250 TND')

        self._auth(self.client_user)
        self.client.post(f'/api/trip-requests/{demande}/accept-counter/')
        self._attendre(self.transporter, 'accepté votre contre-proposition')

        self._auth(self.transporter)
        reponse = self.client.post(f'/api/jobs/{trajet.id}/transporter-cancel/',
                                   {'reason': 'Camion en panne'}, format='json')
        self.assertEqual(reponse.status_code, 200, reponse.data)
        self._attendre(self.client_user, 'annul')

    def test_demande_acceptee(self):
        trajet = self._trip()
        demande = self._demander(trajet)
        mail.outbox = []
        self._repondre(demande, action='accept')
        self._attendre(self.client_user, 'accepté votre demande')

    def test_alerte_de_trajet(self):
        CorridorAlert.objects.create(
            client=self.client_user, pickup_governorate='Sousse', dropoff_governorate='Tunis')
        self._auth(self.transporter)
        reponse = self.client.post('/api/jobs/return-trip/', {
            'job_type': 'TRANSPORT', 'pickup_address': 'Sousse', 'pickup_governorate': 'Sousse',
            'dropoff_address': 'Tunis', 'dropoff_governorate': 'Tunis',
            'scheduled_time': (timezone.now() + timedelta(days=2)).isoformat(),
            'available_capacity': '2 tonnes', 'description': 'Retour à vide',
        }, format='json')
        self.assertEqual(reponse.status_code, 201, reponse.data)
        self._attendre(self.client_user, 'Sousse → Tunis')


@override_settings(FRONTEND_URL='https://exemple.tn')
class EnvoyerEmailEvenementTests(TestCase):
    META = {'i18n': 'REQUEST_COUNTERED', 'job_id': 7, 'amount': '250.00', 'note': ''}

    def setUp(self):
        self.user = User.objects.create_user(
            username='leila', email='leila@test.tn', password='x', role='CLIENT', first_name='Leila')

    def _envoyer(self, message='Le transporteur propose 250 TND.', **meta):
        envoyer_email_evenement(self.user, 'Contre-proposition', message, {**self.META, **meta})

    def test_le_bouton_mene_au_trajet(self):
        self._envoyer()
        html = mail.outbox[0].alternatives[0][0]
        self.assertIn('href="https://exemple.tn/trajets/7"', html)

    def test_en_arabe(self):
        Profile.objects.update_or_create(user=self.user, defaults={'language_pref': 'ar'})
        self._envoyer()
        self.assertRegex(mail.outbox[0].subject, '[\u0600-\u06FF]')
        self.assertIn('dir="rtl"', mail.outbox[0].alternatives[0][0])

    def test_un_lien_ecrit_par_un_utilisateur_n_est_pas_cliquable(self):
        self._envoyer(message='« Payez sur https://piege.example/ » <b>vite</b>')
        html = mail.outbox[0].alternatives[0][0]
        self.assertNotIn('href="https://piege.example', html)
        self.assertNotIn('<b>vite</b>', html)

    def test_un_retour_a_la_ligne_dans_le_titre_ne_bloque_pas_l_envoi(self):
        envoyer_email_evenement(self.user, 'Titre\nBcc: x@y.z', 'Texte', self.META)
        self.assertNotIn('\n', mail.outbox[0].subject)

    def test_e_mails_desactives_ou_evenement_mineur(self):
        self._envoyer(i18n='TRACKING_LOADED')
        NotificationPreference.objects.update_or_create(
            user=self.user, defaults={'email_enabled': False})
        self._envoyer()
        self.assertEqual(mail.outbox, [])

    def test_une_panne_d_envoi_reste_sans_effet_et_sans_adresse_au_journal(self):
        with patch('notifications.emails_evenements.send_mail',
                   side_effect=OSError('refus de leila@test.tn')), \
                self.assertLogs('transporti', 'ERROR') as journal:
            self._envoyer()
        self.assertNotIn('leila@test.tn', ''.join(journal.output))
