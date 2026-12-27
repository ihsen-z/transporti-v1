"""
Les annonces d'une action partent APRÈS son enregistrement.

Constat de l'audit du 25/12 : notifications, e-mails et messages de
conversation partaient au milieu de la transaction, mission verrouillée. Un
serveur d'e-mail lent bloquait les autres requêtes sur la mission, et une
annonce pouvait partir pour une action finalement annulée.

Ces tests gardent volontairement le client de test ordinaire (pas
`ClientQuiEnregistre`) : ils regardent ce qui existe AVANT que les suites ne
soient jouées, puis ce qui se passe quand la transaction est annulée.
"""
from decimal import Decimal

from django.core import mail
from django.db import transaction
from django.test import override_settings
from rest_framework.test import APITestCase

from logistics.models import ReturnTripRequest
from logistics.tests.test_trip_requests import TripRequestTestBase
from messaging.models import Conversation, Message
from notifications.models import Notification
from payments.models import Booking


class _Panne(Exception):
    """Erreur provoquée pour faire annuler la transaction englobante."""


@override_settings(
    REST_FRAMEWORK={'DEFAULT_THROTTLE_CLASSES': [], 'DEFAULT_THROTTLE_RATES': {}},
    PAYMENT_GATEWAY='SANDBOX',
)
class SuitesApresCommitTests(TripRequestTestBase):
    # Client ordinaire : rien n'est joué tout seul à la fin de la requête.
    client_class = APITestCase.client_class

    def _demande(self, trip, client, prix='200.00'):
        # Créée en base, sans passer par l'API : la création d'une demande
        # notifie le transporteur, ce qui brouillerait les comptes ci-dessous.
        return ReturnTripRequest.objects.create(
            job=trip, client=client, description='Un frigo et 5 cartons',
            proposed_price=Decimal(prix), payment_method='COD',
        )

    def _accepter(self, demande):
        self._auth(self.transporter)
        return self.client.post(
            f'/api/trip-requests/{demande.id}/respond/', {'action': 'accept'}, format='json',
        )

    def _rien_n_est_annonce(self):
        self.assertEqual(Notification.objects.count(), 0)
        self.assertEqual(Message.objects.count(), 0)
        self.assertEqual(len(mail.outbox), 0)

    def test_acceptation_rien_ne_part_avant_l_enregistrement(self):
        trip = self._trip()
        retenue = self._demande(trip, self.client_user)
        perdante = self._demande(trip, self.client_user2, prix='180.00')

        with self.captureOnCommitCallbacks() as suites:
            r = self._accepter(retenue)

        self.assertEqual(r.status_code, 200, r.data)
        # L'état métier, lui, est bien écrit dans la transaction...
        trip.refresh_from_db()
        perdante.refresh_from_db()
        self.assertEqual(trip.status, 'MATCHED')
        self.assertEqual(perdante.status, 'REJECTED')
        self.assertTrue(Booking.objects.filter(job=trip).exists())
        self.assertTrue(Conversation.objects.filter(job=trip).exists())
        # ... mais personne n'est encore prévenu.
        self._rien_n_est_annonce()
        self.assertTrue(suites)

        # L'enregistrement a lieu : les suites partent, dans l'ordre.
        for suite in suites:
            suite()
        self.assertEqual(
            list(Notification.objects.order_by('id').values_list('user_id', 'type')),
            [(self.client_user2.id, 'TRIP_REQUEST_REJECTED'),
             (self.client_user.id, 'TRIP_REQUEST_ACCEPTED')],
        )
        self.assertEqual(
            list(Message.objects.values_list('system_code', flat=True)),
            ['REQUEST_ACCEPTED_COD'],
        )

    def test_acceptation_annulee_n_annonce_rien(self):
        trip = self._trip()
        retenue = self._demande(trip, self.client_user)
        self._demande(trip, self.client_user2, prix='180.00')

        # `execute=True` joue tout ce qui survit à la transaction : après une
        # annulation, il ne doit rien rester à jouer.
        with self.captureOnCommitCallbacks(execute=True) as suites:
            with self.assertRaises(_Panne):
                with transaction.atomic():
                    r = self._accepter(retenue)
                    self.assertEqual(r.status_code, 200, r.data)
                    raise _Panne()

        self.assertEqual(suites, [])
        trip.refresh_from_db()
        self.assertEqual(trip.status, 'PUBLISHED')
        self.assertFalse(Booking.objects.filter(job=trip).exists())
        self._rien_n_est_annonce()

    def test_reservation_directe_annulee_n_envoie_ni_e_mail_ni_notification(self):
        trip = self._trip(instant_booking=True)
        self._auth(self.client_user)

        with self.captureOnCommitCallbacks(execute=True) as suites:
            with self.assertRaises(_Panne):
                with transaction.atomic():
                    r = self.client.post(
                        f'/api/jobs/{trip.id}/book-return/',
                        {'proposed_price': '100', 'payment_method': 'COD'}, format='json',
                    )
                    self.assertEqual(r.status_code, 201, r.data)
                    raise _Panne()

        self.assertEqual(suites, [])
        self._rien_n_est_annonce()

    def test_reservation_directe_enregistree_envoie_e_mail_et_notification(self):
        # Contre-épreuve du test précédent : sans annulation, tout part bien.
        trip = self._trip(instant_booking=True)
        self._auth(self.client_user)

        with self.captureOnCommitCallbacks(execute=True):
            r = self.client.post(
                f'/api/jobs/{trip.id}/book-return/',
                {'proposed_price': '100', 'payment_method': 'COD'}, format='json',
            )
            self.assertEqual(r.status_code, 201, r.data)
            # Encore dans la transaction : rien n'est parti.
            self._rien_n_est_annonce()

        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.transporter.email])
        self.assertTrue(Notification.objects.filter(
            user=self.transporter, type='OFFER_ACCEPTED').exists())
        self.assertEqual(
            list(Message.objects.values_list('system_code', flat=True)),
            ['RETURN_TRIP_BOOKED_COD'],
        )
