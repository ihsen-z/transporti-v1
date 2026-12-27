"""
Les listes ne doivent pas coûter une requête de plus par ligne affichée.

Audit du 25/12/2026 : une page de 20 trajets ou de 20 offres coûtait de 100 à
250 requêtes, sur une base distante et un seul processus serveur. Chaque test
mesure la même liste avec 3 puis 15 lignes : le nombre de requêtes doit rester
le même. On compare deux mesures plutôt que de figer un nombre exact, qui
casserait au moindre changement et diffère entre SQLite et PostgreSQL.

Le contenu est vérifié à part : compter moins de requêtes ne vaut rien si les
valeurs renvoyées changent.
"""
from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace

from django.contrib.auth import get_user_model
from django.db import connection
from django.test import override_settings
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from logistics.models import JobEvent, Offer, ReturnTripRequest, TransportJob
from logistics.serializers import OfferListSerializer, TransportJobListSerializer
from logistics.tests.test_parcours_retour import ReturnTripJourneyBase, V1
from reviews.models import Review
from trust.models import TrustProfile, VerificationStatus

User = get_user_model()

# Des corridors tous différents : la grille tarifaire ne doit pas être relue
# pour chaque trajet, même quand aucun calcul ne se répète.
DEPARTS = [
    'Sfax', 'Sousse', 'Nabeul', 'Bizerte', 'Kairouan', 'Gafsa', 'Tozeur',
    'Monastir', 'Mahdia', 'Kef', 'Siliana', 'Jendouba', 'Zaghouan',
    'Kasserine', 'Tataouine',
]


class ListesBase(ReturnTripJourneyBase):
    """Fabrique des transporteurs, des clients et leur historique."""

    def setUp(self):
        super().setUp()
        self._numero = 0

    def _suivant(self) -> int:
        self._numero += 1
        return self._numero

    def _transporteur(self):
        n = self._suivant()
        user = User.objects.create_user(
            username=f'nq_tr{n}', email=f'nq_tr{n}@test.tn',
            password='SecurePass123!', role='TRANSPORTER',
            first_name=f'Tr{n}', last_name='Test',
        )
        TrustProfile.objects.create(
            user=user, verification_status=VerificationStatus.VERIFIED,
            verified_at=timezone.now(), trust_score=70,
        )
        return user

    def _client(self):
        n = self._suivant()
        return User.objects.create_user(
            username=f'nq_cl{n}', email=f'nq_cl{n}@test.tn',
            password='SecurePass123!', role='CLIENT',
            first_name=f'Cl{n}', last_name='Test',
        )

    def _demande_classique(self, client, statut='PUBLISHED'):
        return TransportJob.objects.create(
            owner=client, status=statut, job_type='TRANSPORT',
            pickup_address='12 rue de Sfax', pickup_governorate='Sfax',
            dropoff_address='3 avenue de Tunis', dropoff_governorate='Tunis',
            scheduled_time=timezone.now() + timedelta(days=3),
        )

    def _offre(self, job, transporteur, statut='PENDING'):
        return Offer.objects.create(
            job=job, transporter=transporteur, status=statut,
            price_net=Decimal('100.00'), commission_amount=Decimal('10.00'),
            total_price=Decimal('110.00'),
            valid_until=timezone.now() + timedelta(days=1),
        )

    def _mission_livree(self, transporteur, client, note=None):
        """Une mission terminée ; `note` ajoute l'avis du client."""
        job = self._demande_classique(client, statut='COMPLETED')
        self._offre(job, transporteur, statut='ACCEPTED')
        if note is not None:
            # bulk_create : Review.save() exige un parcours complet de mission,
            # qui n'est pas le sujet de ces tests.
            Review.objects.bulk_create([Review(
                job=job, reviewer=client, target=transporteur,
                role='CLIENT', rating=note,
            )])
        return job

    def _mission_annulee_par(self, transporteur, client):
        """Même trace que logistics/views/jobs/cancel_transporter.py."""
        job = self._demande_classique(client)
        self._offre(job, transporteur, statut='WITHDRAWN')
        JobEvent.objects.create(
            job=job, event='CANCELLED_BY_TRANSPORTER', actor=transporteur,
        )

    def _trajet_retour(self, transporteur, depart):
        return TransportJob.objects.create(
            owner=transporteur, status='PUBLISHED', job_type='TRANSPORT',
            is_return_trip=True,
            pickup_address=f'{depart} Centre', pickup_governorate=depart,
            dropoff_address='Tunis Centre', dropoff_governorate='Tunis',
            scheduled_time=timezone.now() + timedelta(days=2),
            price_tnd_min=Decimal('40.00'), price_tnd_max=Decimal('60.00'),
        )

    def _mesurer(self, url):
        """Nombre de requêtes SQL d'un GET, et les lignes renvoyées."""
        with CaptureQueriesContext(connection) as requetes:
            reponse = self.client.get(url)
        self.assertEqual(reponse.status_code, 200, reponse.data)
        return len(requetes), reponse.data['results']

    def _verifier_constance(self, url, ajouter_une_ligne, deja=0):
        """3 lignes, puis 15 : le coût en requêtes ne doit pas bouger."""
        for _ in range(3 - deja):
            ajouter_une_ligne()
        avec_3, lignes = self._mesurer(url)
        self.assertEqual(len(lignes), 3)

        for _ in range(12):
            ajouter_une_ligne()
        avec_15, lignes = self._mesurer(url)
        self.assertEqual(len(lignes), 15)

        self.assertEqual(
            avec_3, avec_15,
            f'{url} : {avec_3} requêtes pour 3 lignes, {avec_15} pour 15.',
        )


class NombreDeRequetesTests(ListesBase):

    def test_liste_publique(self):
        self.trip.delete()  # on ne garde que les trajets fabriqués ici
        client = self._client()

        def ajouter():
            transporteur = self._transporteur()
            self._mission_livree(transporteur, client, note=4)
            depart = DEPARTS[TransportJob.objects.filter(is_return_trip=True).count()]
            trajet = self._trajet_retour(transporteur, depart)
            self._offre(trajet, self._transporteur())

        self.client.force_authenticate(user=None)  # un visiteur
        self._verifier_constance(f'{V1}/jobs/public/', ajouter)

    @override_settings(CLASSIC_CHANNEL_ENABLED=True)
    def test_offres_d_une_mission(self):
        demande = self._demande_classique(self.client_user)

        def ajouter():
            transporteur = self._transporteur()
            self._mission_livree(transporteur, self.client_user, note=5)
            self._mission_annulee_par(transporteur, self._client())
            self._offre(demande, transporteur)

        self._auth(self.client_user)
        self._verifier_constance(f'{V1}/jobs/{demande.id}/offers/', ajouter)

    def test_demandes_d_un_trajet(self):
        def ajouter():
            ReturnTripRequest.objects.create(
                job=self.trip, client=self._client(),
                description='Deux palettes', proposed_price=Decimal('180.00'),
            )

        self._auth(self.transporter)
        self._verifier_constance(f'{V1}/jobs/{self.trip.id}/requests/', ajouter)


class ContenuDesListesTests(ListesBase):
    """Les valeurs d'un cas connu, et l'égalité avec le calcul ligne à ligne."""

    def test_trajet_public_offres_en_attente_et_note(self):
        client = self._client()
        self._mission_livree(self.transporter, client, note=5)
        self._mission_livree(self.transporter, client, note=4)
        self._offre(self.trip, self._transporteur())
        self._offre(self.trip, self._transporteur())
        self._offre(self.trip, self._transporteur(), statut='REJECTED')

        self.client.force_authenticate(user=None)
        _, lignes = self._mesurer(f'{V1}/jobs/public/')
        ligne = next(l for l in lignes if l['id'] == self.trip.id)

        self.assertEqual(ligne['offer_count'], 2)
        self.assertEqual(ligne['owner_rating'], 4.5)
        self.assertEqual(ligne['owner_review_count'], 2)
        self.assertEqual(ligne['owner_verification_status'], 'VERIFIED')
        # Sfax → Tunis au prix de 150 : moins cher qu'un trajet dédié.
        self.assertIsNotNone(ligne['estimated_savings'])
        self.assertAlmostEqual(
            ligne['savings_basis'], ligne['estimated_savings'] + 150.0,
        )

        # Sans les annotations de la vue, le sérialiseur calcule ligne à
        # ligne : le résultat doit être identique.
        seul = TransportJobListSerializer(
            TransportJob.objects.get(id=self.trip.id),
        ).data
        self.assertEqual(dict(ligne), dict(seul))

    def test_trajet_sans_avis_ni_offre(self):
        self.client.force_authenticate(user=None)
        _, lignes = self._mesurer(f'{V1}/jobs/public/')
        self.assertEqual(lignes[0]['offer_count'], 0)
        self.assertIsNone(lignes[0]['owner_rating'])
        self.assertEqual(lignes[0]['owner_review_count'], 0)

    @override_settings(CLASSIC_CHANNEL_ENABLED=True)
    def test_offre_missions_livrees_et_taux_de_reussite(self):
        """2 missions livrées, 1 annulée par le transporteur : 2 et 67 %."""
        autre_client = self._client()
        self._mission_livree(self.transporter, self.client_user, note=5)
        self._mission_livree(self.transporter, autre_client, note=4)
        self._mission_annulee_par(self.transporter, autre_client)

        demande = self._demande_classique(self.client_user)
        offre = self._offre(demande, self.transporter)

        self._auth(self.client_user)
        _, lignes = self._mesurer(f'{V1}/jobs/{demande.id}/offers/')
        self.assertEqual(len(lignes), 1)
        ligne = lignes[0]

        self.assertEqual(ligne['transporter_jobs_count'], 2)
        self.assertEqual(ligne['transporter_completion_rate'], 67)
        self.assertEqual(ligne['transporter_rating'], 4.5)
        # Une seule des deux missions livrées l'a été pour ce client.
        self.assertTrue(ligne['has_worked_together'])
        self.assertEqual(ligne['past_jobs_count'], 1)
        self.assertEqual(ligne['trust_badge'], {
            'verification_status': 'VERIFIED', 'trust_score': 80,
            'is_verified': True,
        })
        self.assertEqual(ligne['job_pickup'], '12 rue de Sfax')

        seul = OfferListSerializer(
            Offer.objects.get(id=offre.id),
            context={'request': SimpleNamespace(user=self.client_user)},
        ).data
        self.assertEqual(dict(ligne), dict(seul))

    @override_settings(CLASSIC_CHANNEL_ENABLED=True)
    def test_offre_d_un_transporteur_sans_historique(self):
        """Aucune mission : 0 livrée et pas de taux, jamais un faux 100 %."""
        nouveau = User.objects.create_user(
            username='nq_nouveau', email='nq_nouveau@test.tn',
            password='SecurePass123!', role='TRANSPORTER',
            first_name='Nouveau', last_name='Venu',
        )  # volontairement sans profil de confiance
        demande = self._demande_classique(self.client_user)
        self._offre(demande, nouveau)

        self._auth(self.client_user)
        _, lignes = self._mesurer(f'{V1}/jobs/{demande.id}/offers/')

        self.assertEqual(lignes[0]['transporter_jobs_count'], 0)
        self.assertIsNone(lignes[0]['transporter_completion_rate'])
        self.assertEqual(lignes[0]['transporter_rating'], 0.0)
        self.assertFalse(lignes[0]['has_worked_together'])
        self.assertEqual(lignes[0]['trust_badge']['verification_status'], 'NO_PROFILE')
