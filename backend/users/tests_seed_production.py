"""
`seed_test_data` ne tourne jamais en production (audit du 25/12/2026).

La commande crée un administrateur et un modérateur dont le mot de passe est
écrit dans le code d'un dépôt public : en production ce serait une porte ouverte.
"""
from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import RequestFactory, TestCase, override_settings

from users.views.maintenance import seed_db_view

User = get_user_model()


class SeedInterditEnProductionTests(TestCase):

    @override_settings(IS_PRODUCTION=True)
    def test_la_commande_refuse_et_ne_cree_personne(self):
        with self.assertRaises(CommandError):
            call_command('seed_test_data', stdout=StringIO(), stderr=StringIO())
        self.assertEqual(User.objects.count(), 0)

    @override_settings(IS_PRODUCTION=True)
    def test_l_option_clear_ne_contourne_pas_la_garde(self):
        temoin = User.objects.create_user(
            username='temoin', email='temoin@test.transporti.tn', password='SecurePass123!')
        with self.assertRaises(CommandError):
            call_command('seed_test_data', '--clear', stdout=StringIO(), stderr=StringIO())
        # Rien n'est effacé non plus : la garde passe avant tout le reste.
        self.assertTrue(User.objects.filter(pk=temoin.pk).exists())

    @override_settings(IS_PRODUCTION=True, ENABLE_SEED_ENDPOINT=True)
    def test_la_route_http_passe_par_la_meme_garde(self):
        # Même si la route était ouverte par erreur, la commande refuse.
        reponse = seed_db_view(RequestFactory().get('/api/auth/seed/'))
        self.assertEqual(reponse.status_code, 500)
        self.assertEqual(User.objects.count(), 0)

    @override_settings(IS_PRODUCTION=False, ENABLE_SEED_ENDPOINT=False)
    def test_la_route_http_est_fermee_par_defaut(self):
        reponse = seed_db_view(RequestFactory().get('/api/auth/seed/'))
        self.assertEqual(reponse.status_code, 404)
