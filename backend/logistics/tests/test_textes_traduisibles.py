"""
Messages automatiques et notifications : chacun porte de quoi être traduit.

Recette du 09/12 : un utilisateur arabophone lisait « Mission terminée — La
livraison a été confirmée » et « Leila propose 170.00 TND » en français, au
milieu d'une application en arabe. Le serveur joint désormais un code stable et
les valeurs de la phrase ; les applications écrivent le texte. Ces tests
verrouillent ce contrat, et le texte français de repli.
"""
from decimal import Decimal

from messaging.models import Message
from messaging.services import send_system_message
from messaging.system_messages import libelle_paiement, montant_lisible
from notifications.models import Notification

from .test_trip_requests import TripRequestTestBase


class MontantLisibleTests(TripRequestTestBase):
    def test_retire_les_zeros_inutiles(self):
        self.assertEqual(montant_lisible(Decimal('170.00')), '170')
        self.assertEqual(montant_lisible('12.50'), '12,5')
        self.assertEqual(montant_lisible(100), '100')

    def test_pas_de_sigle_interne(self):
        self.assertNotIn('COD', libelle_paiement('COD'))
        self.assertEqual(libelle_paiement('DIGITAL'), 'paiement en ligne')


class TextesTraduisiblesTests(TripRequestTestBase):
    def test_la_notification_de_demande_porte_sa_cle_et_ses_valeurs(self):
        trip = self._trip()
        self.assertEqual(self._request(trip, price='170.00', payment='COD').status_code, 201)

        notif = Notification.objects.get(
            user=self.transporter, type='TRIP_REQUEST_RECEIVED')
        self.assertEqual(notif.metadata['i18n'], 'REQUEST_RECEIVED')
        self.assertEqual(notif.metadata['amount'], '170.00')
        self.assertEqual(notif.metadata['from'], 'Sousse')
        self.assertEqual(notif.metadata['to'], 'Tunis')
        # Texte de repli : montant propre, sans « .00 ».
        self.assertIn('170 TND', notif.message)
        self.assertNotIn('170.00', notif.message)

    def test_le_message_d_acceptation_porte_son_code(self):
        trip = self._trip()
        resp = self._request(trip, price='170.00', payment='COD')
        self._auth(self.transporter)
        r = self.client.post(
            f"/api/trip-requests/{resp.data['request']['id']}/respond/",
            {'action': 'accept'}, format='json')
        self.assertEqual(r.status_code, 200, r.data)

        message = Message.objects.filter(
            conversation__job=trip, is_system=True).latest('id')
        self.assertEqual(message.system_code, 'REQUEST_ACCEPTED_COD')
        self.assertIn('amount', message.system_params)
        self.assertNotIn('(COD)', message.content)
        self.assertIn('en espèces à la livraison', message.content)

    def test_l_api_expose_le_code_du_message(self):
        trip = self._trip()
        send_system_message(trip, 'Mission terminée.', code='JOB_COMPLETED')
        self._auth(self.transporter)
        r = self.client.get(f'/api/jobs/{trip.id}/messages/')
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data['messages'][-1]['system_code'], 'JOB_COMPLETED')
        self.assertIn('pickup_governorate', r.data['job'])


class RepriseDesAnciennesNotificationsTests(TripRequestTestBase):
    """La migration 0007 reconnaît les anciens textes, et seulement eux."""

    def setUp(self):
        super().setUp()
        import importlib
        self.cle_pour = importlib.import_module(
            'notifications.migrations.0007_cle_anciennes_notifications').cle_pour

    def _notif(self, type_, message):
        return Notification(user=self.transporter, type=type_, title='x', message=message)

    def test_reconnait_une_demande_recue(self):
        ajout = self.cle_pour(self._notif(
            'TRIP_REQUEST_RECEIVED',
            'Leila propose 170.00 TND pour votre trajet Sfax → Tunis.'))
        self.assertEqual(ajout, {
            'i18n': 'REQUEST_RECEIVED', 'name': 'Leila', 'amount': '170.00',
            'from': 'Sfax', 'to': 'Tunis',
        })

    def test_distingue_especes_et_paiement_en_ligne(self):
        especes = self.cle_pour(self._notif(
            'TRIP_REQUEST_ACCEPTED',
            'Le transporteur a accepté votre demande (170.00 TND). La mission peut '
            'démarrer : le transporteur confirme le départ, et vous payez en espèces '
            'à la livraison.'))
        en_ligne = self.cle_pour(self._notif(
            'TRIP_REQUEST_ACCEPTED',
            'Le transporteur a accepté votre demande (90.00 TND). Finalisez le '
            'paiement pour démarrer la mission.'))
        self.assertEqual(especes['i18n'], 'REQUEST_ACCEPTED_COD')
        self.assertEqual(en_ligne['i18n'], 'REQUEST_ACCEPTED_DIGITAL')

    def test_laisse_un_texte_inconnu_tel_quel(self):
        self.assertIsNone(self.cle_pour(self._notif('JOB_COMPLETED', 'Texte libre.')))
        self.assertIsNone(self.cle_pour(self._notif('SYSTEM_ALERT', 'Maintenance ce soir.')))
