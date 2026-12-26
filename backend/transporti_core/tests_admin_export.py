"""
Exports CSV de l'administration (audit du 25/12/2026).

Deux garanties : le jeton ne voyage plus dans l'URL, et une cellule saisie par
une personne ne peut pas s'exécuter comme une formule dans le tableur.
"""
import csv
from datetime import timedelta
from decimal import Decimal
from io import StringIO

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, override_settings
from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from logistics.models import TransportJob
from transporti_core.csv_securise import cellule_sure, ligne_sure

User = get_user_model()

URL_USERS = '/api/admin/users/export/'
URL_JOBS = '/api/admin/jobs/export/'
SANS_LIMITE = {'DEFAULT_THROTTLE_CLASSES': [], 'DEFAULT_THROTTLE_RATES': {}}


def lire_csv(reponse) -> list[list[str]]:
    """Lignes du CSV renvoyé (sans la marque d'ordre des octets du début)."""
    texte = reponse.content.decode('utf-8').lstrip('\ufeff')
    return list(csv.reader(StringIO(texte), delimiter=';'))


class CelluleSureTests(SimpleTestCase):

    def test_les_debuts_de_formule_sont_neutralises(self):
        for piege in ('=1+1', '+1', '-1', '@SUM(A1)', '\t=1', '\r=1'):
            self.assertEqual(cellule_sure(piege), "'" + piege)

    def test_un_texte_ordinaire_ne_change_pas(self):
        for texte in ('Amine', 'a=b', 'amine@test.tn', '', '12 rue -A-'):
            self.assertEqual(cellule_sure(texte), texte)

    def test_les_nombres_ne_sont_pas_touches(self):
        # Un montant négatif légitime reste un nombre.
        self.assertEqual(ligne_sure([-12.5, -3, Decimal('-1.5'), None]),
                         [-12.5, -3, Decimal('-1.5'), None])


@override_settings(REST_FRAMEWORK=SANS_LIMITE)
class ExportAuthentificationTests(APITestCase):

    def setUp(self):
        self.admin = User.objects.create_user(
            username='ex_admin', email='exadmin@test.tn', password='SecurePass123!', role='ADMIN')
        self.client_user = User.objects.create_user(
            username='ex_client', email='exclient@test.tn', password='SecurePass123!', role='CLIENT')

    def _jeton(self, user) -> str:
        return str(AccessToken.for_user(user))

    def test_le_jeton_dans_l_url_est_refuse(self):
        for url in (URL_USERS, URL_JOBS):
            r = self.client.get(url, {'token': self._jeton(self.admin)})
            self.assertEqual(r.status_code, 401, url)

    def test_l_en_tete_d_un_admin_est_accepte(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self._jeton(self.admin)}')
        for url in (URL_USERS, URL_JOBS):
            r = self.client.get(url)
            self.assertEqual(r.status_code, 200, url)
            self.assertTrue(r['Content-Type'].startswith('text/csv'))

    def test_l_en_tete_d_un_client_est_refuse(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self._jeton(self.client_user)}')
        for url in (URL_USERS, URL_JOBS):
            self.assertEqual(self.client.get(url).status_code, 403, url)

    def test_sans_jeton_c_est_refuse(self):
        for url in (URL_USERS, URL_JOBS):
            self.assertEqual(self.client.get(url).status_code, 401, url)


@override_settings(REST_FRAMEWORK=SANS_LIMITE)
class ExportCellulesPiegeesTests(APITestCase):

    PIEGE = '=HYPERLINK("http://pirate.example","Cliquez")'

    def setUp(self):
        self.admin = User.objects.create_user(
            username='ex_admin2', email='exadmin2@test.tn', password='SecurePass123!', role='ADMIN')
        self.piegeur = User.objects.create_user(
            username='ex_piege', email='expiege@test.tn', password='SecurePass123!',
            role='CLIENT', first_name=self.PIEGE, last_name='@SUM(1)', phone='+21620000000')
        self.client.force_authenticate(self.admin)

    def test_export_utilisateurs(self):
        lignes = lire_csv(self.client.get(URL_USERS))
        ligne = next(l for l in lignes if 'expiege@test.tn' in l)

        self.assertIn("'" + self.PIEGE, ligne)
        self.assertIn("'@SUM(1)", ligne)
        self.assertIn("'+21620000000", ligne)
        # Aucune cellule de tout l'export ne commence par un début de formule.
        for cellule in (c for l in lignes[1:] for c in l):
            self.assertFalse(cellule.startswith(('=', '+', '@', '\t', '\r')), cellule)

    def test_export_missions(self):
        TransportJob.objects.create(
            owner=self.piegeur, job_type='TRANSPORT', status='PUBLISHED',
            pickup_address='=cmd|calc', dropoff_address='-2+3',
            pickup_governorate='Sfax', dropoff_governorate='Tunis',
            scheduled_time=timezone.now() + timedelta(days=2),
        )
        lignes = lire_csv(self.client.get(URL_JOBS))
        ligne = lignes[1]

        self.assertIn("'=cmd|calc", ligne)
        self.assertIn("'-2+3", ligne)
        # Le nom du client (prénom piégé + nom) est neutralisé lui aussi.
        self.assertTrue(any(c.startswith("'=HYPERLINK") for c in ligne), ligne)
        for cellule in ligne:
            self.assertFalse(cellule.startswith(('=', '+', '@')), cellule)
