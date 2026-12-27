"""Trajet dont le départ est passé, trajet modifié, contacts après l'accord."""
from datetime import timedelta

from django.core import mail
from django.utils import timezone

from logistics.models import ReturnTripRequest, TransportJob
from notifications.models import Notification
from .test_trip_requests import TripRequestTestBase


def _demande(trajet, client, **extra):
    return ReturnTripRequest.objects.create(
        job=trajet, client=client, description='Canapé deux places',
        proposed_price='200.00', payment_method='COD', **extra)


class TrajetExpireTests(TripRequestTestBase):
    """Une demande restée sans réponse ne s'accepte plus après le départ."""

    def setUp(self):
        super().setUp()
        self.trajet = self._trip()
        self.demande = _demande(self.trajet, self.client_user)
        TransportJob.objects.filter(id=self.trajet.id).update(
            scheduled_time=timezone.now() - timedelta(hours=1))

    def _repondre(self, **corps):
        self._auth(self.transporter)
        return self.client.post(
            f'/api/trip-requests/{self.demande.id}/respond/', corps, format='json')

    def _verifier_refus(self, reponse):
        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(reponse.data['code'], 'TRIP_EXPIRED')
        self.trajet.refresh_from_db()
        self.assertEqual(self.trajet.status, 'PUBLISHED')

    def test_accepter(self):
        self._verifier_refus(self._repondre(action='accept'))

    def test_contre_proposer(self):
        self._verifier_refus(self._repondre(action='counter', counter_price='250'))

    def test_accepter_la_contre_proposition(self):
        ReturnTripRequest.objects.filter(id=self.demande.id).update(
            status='COUNTERED', counter_price='250.00')
        self._auth(self.client_user)
        self._verifier_refus(self.client.post(
            f'/api/trip-requests/{self.demande.id}/accept-counter/'))

    def test_refuser_reste_possible(self):
        self.assertEqual(self._repondre(action='reject').status_code, 200)

    def test_reservation_immediate(self):
        TransportJob.objects.filter(id=self.trajet.id).update(instant_booking=True)
        self._auth(self.client_user)
        self._verifier_refus(self.client.post(
            f'/api/jobs/{self.trajet.id}/book-return/',
            {'proposed_price': '200', 'payment_method': 'COD'}, format='json'))


class TrajetModifieTests(TripRequestTestBase):
    """Changer la date ou le parcours ferme les demandes et prévient."""

    def setUp(self):
        super().setUp()
        self.trajet = self._trip()
        self.demande = _demande(self.trajet, self.client_user)
        self.contre = _demande(self.trajet, self.client_user2,
                               status='COUNTERED', counter_price='250.00')

    def _modifier(self, **champs):
        self._auth(self.transporter)
        reponse = self.client.patch(
            f'/api/jobs/{self.trajet.id}/return-trip/', champs, format='json')
        self.assertEqual(reponse.status_code, 200, reponse.data)
        self.demande.refresh_from_db()
        self.contre.refresh_from_db()
        return reponse

    def test_nouvelle_date(self):
        mail.outbox = []
        reponse = self._modifier(
            scheduled_time=(timezone.now() + timedelta(days=9)).isoformat())
        self.assertEqual(reponse.data['closed_requests'], 2)
        self.assertEqual([self.demande.status, self.contre.status], ['REJECTED'] * 2)
        for client in (self.client_user, self.client_user2):
            self.assertTrue(Notification.objects.filter(
                user=client, metadata__i18n='TRIP_CHANGED').exists())
        self.assertCountEqual(
            [m.to[0] for m in mail.outbox],
            [self.client_user.email, self.client_user2.email])

    def test_nouvelle_destination(self):
        self.assertEqual(
            self._modifier(dropoff_governorate='Bizerte').data['closed_requests'], 2)

    def test_capacite_et_valeurs_inchangees_ne_ferment_rien(self):
        reponse = self._modifier(
            available_capacity='3 tonnes', dropoff_governorate='Tunis',
            scheduled_time=self.trajet.scheduled_time.isoformat())
        self.assertEqual(reponse.data['closed_requests'], 0)
        self.assertEqual(self.demande.status, 'PENDING')


class ContactsApresAccordTests(TripRequestTestBase):
    """Dès l'accord, chacun a le téléphone de l'autre ; personne d'autre."""

    def setUp(self):
        super().setUp()
        type(self.client_user).objects.filter(id=self.client_user.id).update(phone='+21620111222')
        type(self.client_user).objects.filter(id=self.transporter.id).update(phone='+21620333444')
        self.client_user.refresh_from_db()
        self.transporter.refresh_from_db()
        self.trajet = self._trip()
        self.demande = _demande(self.trajet, self.client_user)

    def _detail(self, user):
        self._auth(user)
        return self.client.get(f'/api/jobs/{self.trajet.id}/')

    def test_rien_avant_l_accord(self):
        for user in (self.client_user, self.transporter):
            detail = self._detail(user).data
            self.assertIsNone(detail['client_contact'])
            self.assertIsNone(detail['accepted_transporter'])

    def test_des_l_accord(self):
        self._auth(self.transporter)
        self.client.post(f'/api/trip-requests/{self.demande.id}/respond/',
                         {'action': 'accept'}, format='json')

        cote_client = self._detail(self.client_user).data
        self.assertEqual(cote_client['status'], 'MATCHED')
        self.assertEqual(cote_client['accepted_transporter']['phone'], '+21620333444')
        self.assertEqual(cote_client['accepted_transporter']['total_price'], 200.0)
        self.assertTrue(cote_client['delivery_pin'])
        self.assertIsNone(cote_client['client_contact'])

        cote_transporteur = self._detail(self.transporter).data
        self.assertEqual(cote_transporteur['client_contact'], {
            'id': self.client_user.id, 'name': 'Cli Ent', 'phone': '+21620111222'})
        self.assertIsNone(cote_transporteur['delivery_pin'])

        self.assertEqual(self._detail(self.client_user2).status_code, 403)
