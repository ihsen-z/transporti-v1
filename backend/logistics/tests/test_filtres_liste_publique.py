"""
Filtres de la liste publique des trajets : recherche, prix, tri.

Ces tests existent parce que ?q=, ?min_price=, ?max_price= et ?sort_by=
renvoyaient une erreur 500 en production (audit du 25/12/2026) : ils visaient
des champs absents du modèle, et aucun test ne les appelait.

La liste est ouverte aux visiteurs : tous les appels se font sans connexion.
"""
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from logistics.models import TransportJob

User = get_user_model()

URL = '/api/v1/jobs/public/'


@override_settings(
    REST_FRAMEWORK={'DEFAULT_THROTTLE_CLASSES': [], 'DEFAULT_THROTTLE_RATES': {}},
)
class FiltresListePubliqueTests(APITestCase):
    """Trois trajets retour publiés, à des prix et des dates différents."""

    def setUp(self):
        self.transporteur = User.objects.create_user(
            username='filtre_tr', email='filtre_tr@test.tn',
            password='SecurePass123!', role='TRANSPORTER',
            first_name='Slim', last_name='Trabelsi',
        )
        # Prix 100 (sans maximum), dans 3 jours.
        self.bas = self._trajet(
            'Sfax', 'Tunis', jours=3, description='Frigo et machine à laver',
            price_tnd_min=Decimal('100.00'),
        )
        # Fourchette 200 à 300, dans 1 jour.
        self.haut = self._trajet(
            'Sousse', 'Tunis', jours=1, description='Canapé',
            price_tnd_min=Decimal('200.00'), price_tnd_max=Decimal('300.00'),
        )
        # Sans prix annoncé, dans 2 jours.
        self.sans_prix = self._trajet(
            'Gabès', 'Tunis', jours=2, description='Cartons',
        )

    def _trajet(self, depart, arrivee, jours, **champs):
        return TransportJob.objects.create(
            owner=self.transporteur, status='PUBLISHED', job_type='TRANSPORT',
            is_return_trip=True,
            pickup_address=f'{depart} Centre', pickup_governorate=depart,
            dropoff_address=f'{arrivee} Centre', dropoff_governorate=arrivee,
            scheduled_time=timezone.now() + timedelta(days=jours),
            **champs,
        )

    def _ids(self, parametres):
        """Appelle la liste et renvoie les identifiants, dans l'ordre reçu."""
        reponse = self.client.get(URL, parametres)
        self.assertEqual(reponse.status_code, 200, reponse.content)
        return [ligne['id'] for ligne in reponse.data['results']]

    # ----------------------------------------------------------------- prix

    def test_prix_minimum_ecarte_les_trajets_moins_chers(self):
        self.assertEqual(self._ids({'min_price': '150'}), [self.haut.id])

    def test_prix_minimum_compare_au_haut_de_la_fourchette(self):
        # 250 est dans la fourchette 200-300 : le trajet reste.
        self.assertEqual(self._ids({'min_price': '250'}), [self.haut.id])

    def test_prix_maximum_ecarte_les_trajets_plus_chers(self):
        self.assertEqual(self._ids({'max_price': '150'}), [self.bas.id])

    def test_fourchette_complete(self):
        ids = self._ids({'min_price': '50', 'max_price': '500'})
        self.assertCountEqual(ids, [self.bas.id, self.haut.id])

    def test_trajet_sans_prix_ecarte_par_un_filtre_de_prix(self):
        self.assertNotIn(self.sans_prix.id, self._ids({'max_price': '9999'}))

    def test_prix_illisible_ignore_sans_erreur(self):
        for valeur in ('abc', 'NaN', 'Infinity', '-5', ''):
            with self.subTest(valeur=valeur):
                self.assertEqual(len(self._ids({'min_price': valeur})), 3)

    # ------------------------------------------------------------------ tri

    def test_tri_prix_croissant_sans_prix_en_dernier(self):
        self.assertEqual(
            self._ids({'sort_by': 'price_asc'}),
            [self.bas.id, self.haut.id, self.sans_prix.id],
        )

    def test_tri_prix_decroissant_sans_prix_en_dernier(self):
        self.assertEqual(
            self._ids({'sort_by': 'price_desc'}),
            [self.haut.id, self.bas.id, self.sans_prix.id],
        )

    def test_tri_date_la_plus_proche(self):
        self.assertEqual(
            self._ids({'sort_by': 'closest_date'}),
            [self.haut.id, self.sans_prix.id, self.bas.id],
        )

    def test_tri_inconnu_garde_l_ordre_par_defaut(self):
        self.assertEqual(len(self._ids({'sort_by': 'nimporte'})), 3)

    # ------------------------------------------------------------ recherche

    def test_recherche_dans_la_description(self):
        self.assertEqual(self._ids({'q': 'frigo'}), [self.bas.id])

    def test_recherche_dans_le_gouvernorat(self):
        self.assertEqual(self._ids({'q': 'Sousse'}), [self.haut.id])

    def test_recherche_ne_lit_pas_l_adresse(self):
        # « Centre » n'apparaît que dans les adresses, qui sont masquées.
        self.assertEqual(self._ids({'q': 'Centre'}), [])

    def test_recherche_sans_resultat(self):
        self.assertEqual(self._ids({'q': 'piano'}), [])

    # ----------------------------------------------------------- ensemble

    def test_recherche_prix_et_tri_ensemble(self):
        ids = self._ids({'q': 'Tunis', 'min_price': '50', 'sort_by': 'price_desc'})
        self.assertEqual(ids, [self.haut.id, self.bas.id])
