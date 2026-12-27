"""
Transitions de statut interdites, vérifiées par l'API.

Audit du 25/12/2026 (priorité 2). Ce fichier contenait 14 tests de la forme
« job.status = X ; job.save() ; le statut vaut X » : ils vérifiaient que Django
enregistre un champ et ne pouvaient pas échouer. Aucun ne passait par une vue,
alors que ce sont les vues qui portent les règles.

Ici chaque test appelle la route qu'utilise l'application, depuis un état où
l'action n'a pas de sens, et vérifie trois choses : le refus, le statut
inchangé, et qu'aucune dette de commission ni aucun événement n'a été écrit.

Cycle d'un trajet retour payé en espèces :
PUBLISHED → (demande acceptée) MATCHED → (confirm-start) IN_PROGRESS
→ (complete + code de livraison) COMPLETED.
"""
from datetime import timedelta
from decimal import Decimal

from django.db.models import ProtectedError
from django.utils import timezone

from logistics.models import JobEvent, Offer, ReturnTripRequest, TransportJob
from logistics.tests.test_parcours_retour import ReturnTripJourneyBase, V1
from payments.models import Booking, CommissionLedger


class TransitionsInterditesTests(ReturnTripJourneyBase):
    """Une action lancée depuis le mauvais statut est refusée et ne laisse aucune trace."""

    # ------------------------------------------------------------- appels

    def _demarrer(self):
        self._auth(self.transporter)
        return self.client.post(f'{V1}/jobs/{self.trip.id}/confirm-start/')

    def _terminer(self, pin='0000'):
        self._auth(self.transporter)
        return self.client.post(
            f'{V1}/jobs/{self.trip.id}/complete/', {'pin': pin}, format='json',
        )

    def _annuler_cote_client(self):
        self._auth(self.client_user)
        return self.client.post(
            f'{V1}/jobs/{self.trip.id}/client-cancel/',
            {'reason': 'Je change d\'avis'}, format='json',
        )

    def _annuler_cote_transporteur(self):
        self._auth(self.transporter)
        return self.client.post(
            f'{V1}/jobs/{self.trip.id}/transporter-cancel/',
            {'reason': 'Camion en panne'}, format='json',
        )

    # ----------------------------------------------------- états de départ

    def _mission_en_cours(self):
        """Trajet réservé en espèces puis démarré : IN_PROGRESS."""
        self._booked(payment='COD')
        self.assertEqual(self._demarrer().status_code, 200)

    def _mission_livree(self):
        """Trajet réservé, démarré et livré avec le bon code : COMPLETED."""
        self._mission_en_cours()
        self.assertEqual(self._terminer(pin=self._delivery_pin()).status_code, 200)

    def _etat(self):
        """Ce qu'une transition laisse en base : statut, dettes, événements."""
        self.trip.refresh_from_db()
        return {
            'statut': self.trip.status,
            'dettes': CommissionLedger.objects.filter(job_reference=self.trip).count(),
            'evenements': JobEvent.objects.filter(job=self.trip).count(),
        }

    # ------------------------------------------------------------ terminer

    def test_terminer_un_trajet_publie_est_refuse(self):
        # Personne n'a réservé : aucun transporteur n'est assigné.
        reponse = self._terminer()

        self.assertEqual(reponse.status_code, 403, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'PUBLISHED', 'dettes': 0, 'evenements': 0})

    def test_terminer_une_mission_reservee_mais_non_demarree_est_refuse(self):
        self._booked(payment='COD')

        # Le bon code de livraison ne suffit pas : la mission n'a pas démarré.
        reponse = self._terminer(pin=self._delivery_pin())

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'MATCHED', 'dettes': 0, 'evenements': 0})

    def test_terminer_deux_fois_est_refuse(self):
        self._mission_livree()

        reponse = self._terminer(pin=self._delivery_pin())

        self.assertEqual(reponse.status_code, 400, reponse.data)
        # Une seule dette et un seul événement « livrée » : ceux de la vraie livraison.
        self.assertEqual(self._etat(), {'statut': 'COMPLETED', 'dettes': 1, 'evenements': 1})

    def test_terminer_une_mission_annulee_est_refuse(self):
        self._mission_en_cours()
        # Annulée par l'administration, l'offre restant marquée « acceptée » :
        # seul le contrôle du statut peut encore arrêter la livraison.
        TransportJob.objects.filter(id=self.trip.id).update(status='CANCELLED')

        reponse = self._terminer(pin=self._delivery_pin())

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'CANCELLED', 'dettes': 0, 'evenements': 0})

    # ------------------------------------------------------------ démarrer

    def test_demarrer_un_trajet_publie_est_refuse(self):
        reponse = self._demarrer()

        self.assertEqual(reponse.status_code, 403, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'PUBLISHED', 'dettes': 0, 'evenements': 0})

    def test_demarrer_deux_fois_est_refuse(self):
        self._mission_en_cours()

        reponse = self._demarrer()

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'IN_PROGRESS', 'dettes': 0, 'evenements': 0})

    def test_demarrer_une_mission_livree_est_refuse(self):
        self._mission_livree()

        reponse = self._demarrer()

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'COMPLETED', 'dettes': 1, 'evenements': 1})

    def test_demarrer_une_mission_annulee_est_refuse(self):
        self._booked(payment='COD')
        TransportJob.objects.filter(id=self.trip.id).update(status='CANCELLED')

        reponse = self._demarrer()

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'CANCELLED', 'dettes': 0, 'evenements': 0})

    # -------------------------------------------------------------- annuler

    def test_le_client_ne_peut_pas_annuler_une_mission_livree(self):
        demande_id = self._booked(payment='COD')
        self.assertEqual(self._demarrer().status_code, 200)
        self.assertEqual(self._terminer(pin=self._delivery_pin()).status_code, 200)

        reponse = self._annuler_cote_client()

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'COMPLETED', 'dettes': 1, 'evenements': 1})
        # Le contrat et la demande du client restent ceux de la livraison.
        self.assertEqual(ReturnTripRequest.objects.get(id=demande_id).status, 'ACCEPTED')
        self.assertTrue(Booking.objects.filter(job=self.trip).exists())

    def test_le_transporteur_ne_peut_pas_annuler_une_mission_livree(self):
        self._mission_livree()

        reponse = self._annuler_cote_transporteur()

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'COMPLETED', 'dettes': 1, 'evenements': 1})
        self.assertTrue(Offer.objects.filter(job=self.trip, status='ACCEPTED').exists())
        self.assertTrue(Booking.objects.filter(job=self.trip).exists())

    def test_le_client_ne_peut_pas_annuler_sa_mission_classique_livree(self):
        # Canal classique : la mission appartient au client, qui l'annule par
        # `cancel/` (et non `client-cancel/`).
        mission = TransportJob.objects.create(
            owner=self.client_user, status='COMPLETED', job_type='TRANSPORT',
            pickup_address='Sfax', pickup_governorate='Sfax',
            dropoff_address='Tunis', dropoff_governorate='Tunis',
            scheduled_time=timezone.now() + timedelta(days=2),
        )
        self._auth(self.client_user)

        reponse = self.client.post(f'{V1}/jobs/{mission.id}/cancel/')

        self.assertEqual(reponse.status_code, 400, reponse.data)
        mission.refresh_from_db()
        self.assertEqual(mission.status, 'COMPLETED')
        self.assertFalse(JobEvent.objects.filter(job=mission).exists())

    # -------------------------------------------- réserver un trajet déjà pris

    def test_accepter_une_demande_sur_un_trajet_deja_pris_est_refuse(self):
        self._booked(payment='COD')
        # Une demande restée ouverte alors que le trajet est déjà réservé.
        autre_client = type(self.client_user).objects.create_user(
            username='rt_client2', email='rtclient2@test.tn',
            password='SecurePass123!', role='CLIENT',
        )
        en_retard = ReturnTripRequest.objects.create(
            job=self.trip, client=autre_client, description='Un canapé',
            proposed_price=Decimal('300.00'), payment_method='COD',
        )
        self._auth(self.transporter)

        reponse = self.client.post(
            f'{V1}/trip-requests/{en_retard.id}/respond/', {'action': 'accept'}, format='json',
        )

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(self._etat(), {'statut': 'MATCHED', 'dettes': 0, 'evenements': 0})
        en_retard.refresh_from_db()
        self.assertEqual(en_retard.status, 'PENDING')
        # Le contrat reste celui du premier client, à son prix.
        self.assertEqual(Booking.objects.get(job=self.trip).final_price, Decimal('200.00'))
        self.assertEqual(Offer.objects.filter(job=self.trip, status='ACCEPTED').count(), 1)

    def test_envoyer_une_demande_sur_un_trajet_deja_pris_est_refuse(self):
        self._booked(payment='COD')
        autre_client = type(self.client_user).objects.create_user(
            username='rt_client2', email='rtclient2@test.tn',
            password='SecurePass123!', role='CLIENT',
        )
        self._auth(autre_client)

        reponse = self.client.post(f'{V1}/jobs/{self.trip.id}/requests/', {
            'description': 'Un canapé', 'proposed_price': '300.00', 'payment_method': 'COD',
        }, format='json')

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertFalse(ReturnTripRequest.objects.filter(client=autre_client).exists())


class ProtectionDesDonneesTests(ReturnTripJourneyBase):
    """Seul test utile de l'ancien fichier, rendu précis."""

    def test_un_compte_qui_possede_une_mission_ne_peut_pas_etre_supprime(self):
        # `self.trip` appartient au transporteur : la clé étrangère est en PROTECT.
        with self.assertRaises(ProtectedError):
            self.transporter.delete()
        self.assertTrue(TransportJob.objects.filter(id=self.trip.id).exists())
