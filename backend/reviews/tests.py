"""
Avis après livraison — audit du 25/12/2026 (priorité 2).

Ce fichier était le gabarit vide de Django. Règles vérifiées ici, par l'API
(`POST /api/v1/reviews/`) :
- un avis par mission et par partie ;
- seulement sur une mission livrée ;
- seulement par les deux parties de la mission ;
- note de 1 à 5 ;
- l'avis d'une partie reste masqué à l'autre tant qu'elle n'a pas donné le sien.

La mission est un trajet retour payé en espèces : son propriétaire est le
transporteur, le client y est rattaché par sa demande acceptée.
"""
from django.contrib.auth import get_user_model

from logistics.models import ReturnTripRequest
from logistics.tests.test_parcours_retour import ReturnTripJourneyBase, V1
from reviews.models import Review

User = get_user_model()


class AvisBase(ReturnTripJourneyBase):
    """Appels communs : livrer la mission, poster un avis."""

    def _demarrer_la_mission(self):
        self._booked(payment='COD')
        self._auth(self.transporter)
        reponse = self.client.post(f'{V1}/jobs/{self.trip.id}/confirm-start/')
        self.assertEqual(reponse.status_code, 200, reponse.data)

    def _livrer_la_mission(self):
        self._demarrer_la_mission()
        reponse = self.client.post(
            f'{V1}/jobs/{self.trip.id}/complete/', {'pin': self._delivery_pin()}, format='json',
        )
        self.assertEqual(reponse.status_code, 200, reponse.data)

    def _poster_un_avis(self, auteur, note=5, commentaire='Ponctuel et soigneux.'):
        self._auth(auteur)
        return self.client.post(f'{V1}/reviews/', {
            'job_id': self.trip.id, 'rating': note, 'comment': commentaire,
        }, format='json')


class AvisAcceptesTests(AvisBase):
    """Chacune des deux parties peut évaluer l'autre, une fois la mission livrée."""

    def setUp(self):
        super().setUp()
        self._livrer_la_mission()

    def test_le_client_evalue_le_transporteur(self):
        reponse = self._poster_un_avis(self.client_user, note=5)

        self.assertEqual(reponse.status_code, 201, reponse.data)
        avis = Review.objects.get(job=self.trip)
        self.assertEqual(avis.role, 'CLIENT')
        self.assertEqual(avis.reviewer_id, self.client_user.id)
        self.assertEqual(avis.target_id, self.transporter.id)
        self.assertEqual(avis.rating, 5)

    def test_le_transporteur_evalue_le_client(self):
        reponse = self._poster_un_avis(self.transporter, note=4, commentaire='Client disponible.')

        self.assertEqual(reponse.status_code, 201, reponse.data)
        avis = Review.objects.get(job=self.trip)
        self.assertEqual(avis.role, 'TRANSPORTER')
        self.assertEqual(avis.reviewer_id, self.transporter.id)
        self.assertEqual(avis.target_id, self.client_user.id)
        self.assertEqual(avis.rating, 4)

    def test_les_deux_parties_donnent_chacune_leur_avis(self):
        self.assertEqual(self._poster_un_avis(self.client_user).status_code, 201)
        self.assertEqual(self._poster_un_avis(self.transporter).status_code, 201)

        self.assertEqual(Review.objects.filter(job=self.trip).count(), 2)


class AvisRefusesTests(AvisBase):
    """Les cas où un avis n'a pas lieu d'être : refus, et rien d'enregistré."""

    def test_second_avis_de_la_meme_partie_refuse(self):
        self._livrer_la_mission()
        self.assertEqual(self._poster_un_avis(self.client_user, note=5).status_code, 201)

        reponse = self._poster_un_avis(self.client_user, note=1, commentaire='Finalement non.')

        self.assertEqual(reponse.status_code, 400, reponse.data)
        # Le premier avis reste seul, avec sa note d'origine.
        self.assertEqual(Review.objects.get(job=self.trip).rating, 5)

    def test_avis_sur_une_mission_en_cours_refuse(self):
        self._demarrer_la_mission()

        for auteur in (self.client_user, self.transporter):
            with self.subTest(auteur=auteur.username):
                reponse = self._poster_un_avis(auteur)
                self.assertEqual(reponse.status_code, 400, reponse.data)

        self.assertFalse(Review.objects.exists())

    def test_avis_sur_un_trajet_seulement_publie_refuse(self):
        reponse = self._poster_un_avis(self.transporter)

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertFalse(Review.objects.exists())

    def test_avis_d_un_tiers_refuse(self):
        self._livrer_la_mission()
        tiers = User.objects.create_user(
            username='rt_tiers', email='tiers@test.tn',
            password='SecurePass123!', role='CLIENT',
        )

        reponse = self._poster_un_avis(tiers, note=1, commentaire='Je n\'y étais pas.')

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertFalse(Review.objects.exists())

    def test_avis_d_un_client_dont_la_demande_a_ete_refusee_est_refuse(self):
        # Il a demandé ce trajet, mais c'est un autre client qui l'a obtenu :
        # il n'est pas une partie de la mission.
        ecarte = User.objects.create_user(
            username='rt_ecarte', email='ecarte@test.tn',
            password='SecurePass123!', role='CLIENT',
        )
        ReturnTripRequest.objects.create(
            job=self.trip, client=ecarte, description='Un canapé',
            proposed_price='180.00', payment_method='COD', status='REJECTED',
        )
        self._livrer_la_mission()

        reponse = self._poster_un_avis(ecarte, note=1)

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertFalse(Review.objects.exists())

    def test_note_hors_de_1_a_5_refusee(self):
        self._livrer_la_mission()

        for note in (0, 6, -1):
            with self.subTest(note=note):
                reponse = self._poster_un_avis(self.client_user, note=note)
                self.assertEqual(reponse.status_code, 400, reponse.data)

        self.assertFalse(Review.objects.exists())

    def test_avis_sur_une_mission_inexistante_refuse(self):
        self._auth(self.client_user)

        reponse = self.client.post(
            f'{V1}/reviews/', {'job_id': 999999, 'rating': 5}, format='json',
        )

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertFalse(Review.objects.exists())


class AvisMasqueTests(AvisBase):
    """Un avis reste masqué à l'autre partie tant qu'elle n'a pas donné le sien."""

    def setUp(self):
        super().setUp()
        self._livrer_la_mission()
        self.assertEqual(
            self._poster_un_avis(self.client_user, note=2, commentaire='En retard.').status_code,
            201,
        )

    def _avis_recus_par_le_transporteur(self):
        self._auth(self.transporter)
        reponse = self.client.get(f'{V1}/reviews/my/')
        self.assertEqual(reponse.status_code, 200, reponse.data)
        return reponse.data['results']

    def test_le_transporteur_ne_voit_pas_la_note_avant_d_avoir_donne_son_avis(self):
        (avis,) = self._avis_recus_par_le_transporteur()

        self.assertFalse(avis['is_revealed'])
        self.assertIsNone(avis['rating'])
        self.assertNotIn('En retard', avis['comment'])

    def test_la_note_apparait_une_fois_les_deux_avis_donnes(self):
        self.assertEqual(self._poster_un_avis(self.transporter, note=5).status_code, 201)

        (avis,) = self._avis_recus_par_le_transporteur()

        self.assertTrue(avis['is_revealed'])
        self.assertEqual(avis['rating'], 2)
        self.assertEqual(avis['comment'], 'En retard.')
