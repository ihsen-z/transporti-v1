"""
Corrections de l'audit du 25/12/2026 (priorité 1) : intégrité des missions.

Chaque classe porte un constat de l'audit. Les tests décrivent le défaut tel
qu'il se produisait, pour qu'il ne puisse pas revenir sans bruit.
"""
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone

from logistics.models import CounterOffer, Offer, ReturnTripRequest, TransportJob
from logistics.noms import nom_abrege
from logistics.participants import get_job_client
from logistics.tests.test_parcours_retour import ReturnTripJourneyBase, V1
from payments.models import Booking, CommissionLedger
from support.models import AuditLog

User = get_user_model()


class ReservationImmediateTests(ReturnTripJourneyBase):
    """Réservation immédiate d'un trajet retour (prix annoncé : 150 TND)."""

    def setUp(self):
        super().setUp()
        self.trip.instant_booking = True
        self.trip.save()
        self.autre_client = User.objects.create_user(
            username='rt_client2', email='rtclient2@test.tn',
            password='SecurePass123!', role='CLIENT',
            first_name='Sami', last_name='Gharbi',
        )

    def _reserver(self, user, prix='150.00'):
        self._auth(user)
        return self.client.post(f'{V1}/jobs/{self.trip.id}/book-return/', {
            'proposed_price': prix, 'payment_method': 'COD',
        }, format='json')

    def test_prix_sous_le_minimum_refuse(self):
        reponse = self._reserver(self.client_user, prix='0.01')
        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(reponse.data['code'], 'PRICE_BELOW_MINIMUM')
        self.trip.refresh_from_db()
        self.assertEqual(self.trip.status, 'PUBLISHED')

    def test_prix_illisible_refuse_sans_erreur_serveur(self):
        for prix in ('abc', 'NaN', 'Infinity'):
            with self.subTest(prix=prix):
                self.assertEqual(self._reserver(self.client_user, prix).status_code, 400)

    def test_second_client_refuse_et_un_seul_contrat(self):
        self.assertEqual(self._reserver(self.client_user).status_code, 201)
        second = self._reserver(self.autre_client, prix='180.00')
        self.assertEqual(second.status_code, 400, second.data)

        acceptees = ReturnTripRequest.objects.filter(job=self.trip, status='ACCEPTED')
        self.assertEqual(acceptees.count(), 1)
        self.assertEqual(Offer.objects.filter(job=self.trip, status='ACCEPTED').count(), 1)
        self.assertEqual(Booking.objects.get(job=self.trip).final_price, Decimal('150.00'))

    def test_demandes_en_attente_refusees_a_la_reservation(self):
        # L'autre client avait une demande ouverte ; le trajet est pris.
        en_attente = ReturnTripRequest.objects.create(
            job=self.trip, client=self.autre_client, description='Deux cartons',
            proposed_price=Decimal('160.00'), payment_method='COD',
        )
        self.assertEqual(self._reserver(self.client_user).status_code, 201)
        en_attente.refresh_from_db()
        self.assertEqual(en_attente.status, 'REJECTED')

    def test_contrat_perime_remplace_pas_reutilise(self):
        # Un contrat resté d'une réservation précédente à 999 TND.
        ancienne = Offer.objects.create(
            job=self.trip, transporter=self.transporter, status='WITHDRAWN',
            total_price=Decimal('999.00'), price_net=Decimal('900.00'),
            commission_amount=Decimal('99.00'),
            valid_until=timezone.now() + timedelta(days=1),
        )
        Booking.objects.create(
            job=self.trip, accepted_offer=ancienne, final_price=Decimal('999.00'),
            commission_rate=Decimal('0.10'), payment_method='COD',
        )
        self.assertEqual(self._reserver(self.client_user).status_code, 201)
        self.assertEqual(Booking.objects.get(job=self.trip).final_price, Decimal('150.00'))


class ContreOffreApresAccordTests(ReturnTripJourneyBase):
    """Une contre-offre restée en attente ne touche plus une offre acceptée."""

    def setUp(self):
        super().setUp()
        # Mission classique déjà conclue à 224 TND, avec une contre-offre
        # à 20 TND que personne n'a fermée.
        self.mission = TransportJob.objects.create(
            owner=self.client_user, status='MATCHED', job_type='TRANSPORT',
            pickup_address='Sfax', pickup_governorate='Sfax',
            dropoff_address='Tunis', dropoff_governorate='Tunis',
            scheduled_time=timezone.now() + timedelta(days=2),
        )
        self.offre = Offer.objects.create(
            job=self.mission, transporter=self.transporter, status='ACCEPTED',
            total_price=Decimal('224.00'), price_net=Decimal('200.00'),
            commission_amount=Decimal('24.00'),
            valid_until=timezone.now() + timedelta(days=1),
        )
        self.contre = CounterOffer.objects.create(
            offer=self.offre, proposed_price=Decimal('20.00'),
        )

    def test_accepter_la_contre_offre_est_refuse_et_le_prix_ne_bouge_pas(self):
        self._auth(self.transporter)
        reponse = self.client.post(
            f'{V1}/counter-offers/{self.contre.id}/respond/',
            {'action': 'accept'}, format='json',
        )
        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(reponse.data['code'], 'COUNTER_OFFER_EXPIRED')

        self.offre.refresh_from_db()
        self.contre.refresh_from_db()
        self.assertEqual(self.offre.total_price, Decimal('224.00'))
        self.assertEqual(self.offre.commission_amount, Decimal('24.00'))
        self.assertEqual(self.contre.status, 'EXPIRED')

    @override_settings(CLASSIC_CHANNEL_ENABLED=True)
    def test_accepter_une_offre_ferme_ses_contre_offres(self):
        self.mission.status = 'PUBLISHED'
        self.mission.save()
        self.offre.status = 'PENDING'
        self.offre.save()

        self._auth(self.client_user)
        reponse = self.client.post(
            f'{V1}/offers/{self.offre.id}/accept/',
            {'payment_method': 'COD'}, format='json',
        )
        self.assertEqual(reponse.status_code, 200, reponse.data)
        self.contre.refresh_from_db()
        self.assertEqual(self.contre.status, 'EXPIRED')


class AnnulationTransporteurTests(ReturnTripJourneyBase):
    """Le transporteur annule : la demande du client ne reste pas « acceptée »."""

    def test_demande_du_client_fermee_et_trajet_republie(self):
        demande_id = self._booked(payment='COD')
        self._auth(self.transporter)
        reponse = self.client.post(
            f'{V1}/jobs/{self.trip.id}/transporter-cancel/',
            {'reason': 'Camion en panne'}, format='json',
        )
        self.assertEqual(reponse.status_code, 200, reponse.data)

        self.trip.refresh_from_db()
        self.assertEqual(self.trip.status, 'PUBLISHED')
        self.assertEqual(ReturnTripRequest.objects.get(id=demande_id).status, 'CANCELLED')
        # Plus personne n'est reconnu comme client du trajet republié.
        self.assertIsNone(get_job_client(self.trip))
        self.assertFalse(Booking.objects.filter(job=self.trip).exists())


class LivraisonEtCommissionTests(ReturnTripJourneyBase):
    """La dette suit le contrat, et une livraison normale ne sonne aucune alerte."""

    def _demarrer(self):
        self._booked(payment='COD')
        self._auth(self.transporter)
        self.assertEqual(
            self.client.post(f'{V1}/jobs/{self.trip.id}/confirm-start/').status_code, 200,
        )

    def _livrer(self):
        return self.client.post(
            f'{V1}/jobs/{self.trip.id}/complete/',
            {'pin': Booking.objects.get(job=self.trip).delivery_pin}, format='json',
        )

    def test_livraison_normale_sans_alerte_de_commission(self):
        self._demarrer()
        self.assertEqual(self._livrer().status_code, 200)
        self.assertFalse(AuditLog.objects.filter(action='COMMISSION_MISMATCH').exists())
        offre = Offer.objects.get(job=self.trip, status='ACCEPTED')
        dette = CommissionLedger.objects.get(job_reference=self.trip)
        self.assertEqual(dette.amount, offre.commission_amount)

    def test_offre_modifiee_apres_accord_la_dette_suit_le_contrat(self):
        self._demarrer()
        # L'offre est baissée après l'accord (ce que permettait la contre-offre).
        offre = Offer.objects.get(job=self.trip, status='ACCEPTED')
        commission_du_contrat = offre.commission_amount
        Offer.objects.filter(id=offre.id).update(
            total_price=Decimal('20.00'), price_net=Decimal('18.69'),
            commission_amount=Decimal('1.31'),
        )
        self.assertEqual(self._livrer().status_code, 200)

        dette = CommissionLedger.objects.get(job_reference=self.trip)
        self.assertAlmostEqual(dette.amount, commission_du_contrat, delta=Decimal('0.01'))
        self.assertTrue(AuditLog.objects.filter(action='COMMISSION_MISMATCH').exists())

    def test_seconde_livraison_refusee_sans_seconde_dette(self):
        self._demarrer()
        self.assertEqual(self._livrer().status_code, 200)
        self.assertEqual(self._livrer().status_code, 400)
        self.assertEqual(CommissionLedger.objects.filter(job_reference=self.trip).count(), 1)


class NomAbregeTests(ReturnTripJourneyBase):
    """Un nom de famille vide ne fait plus planter la liste publique."""

    def test_liste_publique_avec_transporteur_sans_nom_de_famille(self):
        self.transporter.last_name = ''
        self.transporter.save()
        self.client.force_authenticate(user=None)
        reponse = self.client.get(f'{V1}/jobs/public/')
        self.assertEqual(reponse.status_code, 200, reponse.content)
        self.assertEqual(reponse.data['results'][0]['owner_name'], 'Slim')

    def test_formes_du_nom(self):
        cas = [('Slim', 'Trabelsi', 'Slim T.'), ('Slim', '', 'Slim'),
               ('', 'Trabelsi', 'T.'), ('', '', 'Utilisateur'), (' Slim ', ' ', 'Slim')]
        for prenom, nom, attendu in cas:
            with self.subTest(prenom=prenom, nom=nom):
                self.assertEqual(nom_abrege(User(first_name=prenom, last_name=nom)), attendu)


class ActionsAdminTests(ReturnTripJourneyBase):
    """Un statut forcé par l'administration laisse la mission cohérente."""

    def setUp(self):
        super().setUp()
        self.admin = User.objects.create_user(
            username='rt_admin', email='rtadmin@test.tn',
            password='SecurePass123!', role='ADMIN',
        )

    def _forcer(self, statut):
        self._auth(self.admin)
        return self.client.patch(
            f'/api/admin/jobs/{self.trip.id}/status/',
            {'status': statut, 'reason': 'Décision du support'}, format='json',
        )

    def test_forcer_livree_inscrit_la_commission_en_especes(self):
        self._booked(payment='COD')
        self._auth(self.transporter)
        self.client.post(f'{V1}/jobs/{self.trip.id}/confirm-start/')

        reponse = self._forcer('COMPLETED')
        self.assertEqual(reponse.status_code, 200, reponse.data)
        self.assertTrue(CommissionLedger.objects.filter(job_reference=self.trip).exists())

    def test_remettre_publiee_defait_la_reservation(self):
        demande_id = self._booked(payment='COD')
        reponse = self._forcer('PUBLISHED')
        self.assertEqual(reponse.status_code, 200, reponse.data)

        self.assertFalse(Booking.objects.filter(job=self.trip).exists())
        self.assertFalse(Offer.objects.filter(job=self.trip, status='ACCEPTED').exists())
        self.assertEqual(ReturnTripRequest.objects.get(id=demande_id).status, 'CANCELLED')
