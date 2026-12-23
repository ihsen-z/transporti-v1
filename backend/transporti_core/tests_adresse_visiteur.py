"""Adresse du visiteur derrière Cloudflare + Render (plafonds, audit)."""
from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase, override_settings
from rest_framework.test import APITestCase

from transporti_core.adresse_visiteur import adresse_visiteur, adresse_visiteur_middleware
from transporti_core.client_ip import get_client_ip

CLOUDFLARE = '172.70.1.2'
INTERNE = '10.196.66.107'


class AdresseVisiteurTests(SimpleTestCase):

    def test_chaines_de_proxys(self):
        cas = {
            f'41.226.1.1, {CLOUDFLARE}, {INTERNE}': '41.226.1.1',
            f'41.226.1.1, {INTERNE}': '41.226.1.1',
            f'41.226.1.1, {CLOUDFLARE}, {INTERNE}, 10.0.0.9': '41.226.1.1',
            f'2001:db8::5, {CLOUDFLARE}, {INTERNE}': '2001:db8::5',
            '41.226.1.1': '41.226.1.1',
            # Ce que le client écrit à gauche est ignoré.
            f'6.6.6.6, 41.226.1.1, {CLOUDFLARE}, {INTERNE}': '41.226.1.1',
            f'6.6.6.6, 41.226.1.1, {INTERNE}': '41.226.1.1',
            # Robot hébergé chez Cloudflare : une seule adresse Cloudflare sautée.
            f'6.6.6.6, 104.16.0.5, {CLOUDFLARE}, {INTERNE}': '104.16.0.5',
            # Entrée illisible ou interne à la place du visiteur : on s'arrête.
            f'6.6.6.6, n_importe_quoi, {CLOUDFLARE}, {INTERNE}': CLOUDFLARE,
            f'6.6.6.6, 10.1.1.1, {CLOUDFLARE}, {INTERNE}': CLOUDFLARE,
            # Rien d'exploitable.
            '': None,
            INTERNE: None,
        }
        for entete, attendu in cas.items():
            with self.subTest(entete):
                self.assertEqual(adresse_visiteur(entete), attendu)

    def _vue_par_l_application(self, entete: str) -> str:
        vues: list[str] = []

        def vue(request):
            vues.append(get_client_ip(request))
            return HttpResponse()

        requete = RequestFactory().get('/', HTTP_X_FORWARDED_FOR=entete, REMOTE_ADDR='10.0.0.1')
        adresse_visiteur_middleware(vue)(requete)
        return vues[0]

    def test_l_audit_voit_le_visiteur(self):
        self.assertEqual(
            self._vue_par_l_application(f'6.6.6.6, 41.226.1.1, {CLOUDFLARE}, {INTERNE}'),
            '41.226.1.1',
        )

    def test_sans_proxy_l_entete_n_est_pas_touche(self):
        with override_settings(REST_FRAMEWORK={**settings.REST_FRAMEWORK, 'NUM_PROXIES': 0}):
            self.assertEqual(self._vue_par_l_application('6.6.6.6'), '10.0.0.1')


class PlafondParVisiteurTests(APITestCase):

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def _connexion(self, visiteur: str) -> int:
        return self.client.post(
            '/api/v1/auth/login/', {'email': 'x@t.tn', 'password': 'faux'}, format='json',
            HTTP_X_FORWARDED_FOR=f'{visiteur}, {CLOUDFLARE}, {INTERNE}',
        ).status_code

    def test_un_visiteur_bloque_ne_bloque_pas_les_autres(self):
        # Même proxy Render pour les deux : avant, ils partageaient le plafond.
        statuts = [self._connexion('41.226.1.1') for _ in range(12)]
        self.assertEqual(statuts[-1], 429)
        self.assertNotEqual(self._connexion('41.226.1.2'), 429)
