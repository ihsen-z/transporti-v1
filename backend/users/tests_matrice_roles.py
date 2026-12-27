"""
Matrice d'accès par rôle — audit du 25/12/2026 (priorité 2).

`RequireRole` (users/permissions.py) garde plus de cent vues et n'avait aucun
test direct : une vue d'administration qui perdrait sa ligne
`permission_classes` s'ouvrirait à tous sans qu'aucun test ne le voie.

Deux protections ici :
1. une table explicite (route, méthode, rôles admis) jouée pour chaque profil ;
2. un filet : toute route d'API dont le chemin contient « admin/ », trouvée en
   parcourant la configuration des URL, doit refuser un client connecté. Une
   route d'administration ajoutée demain est donc couverte sans toucher ce fichier.

Les réglages REST réels sont gardés (authentification par jeton) : c'est ce qui
donne 401 à un visiteur non connecté.
"""
import re
from typing import NamedTuple
from unittest import expectedFailure

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.urls import URLPattern, URLResolver, get_resolver
from rest_framework.test import APIClient, APITestCase

from logistics.tests.aides_kyc import verify_transporter

User = get_user_model()

V1 = '/api/v1'
# Identifiant qui n'existe pas : la route est atteinte sans rien modifier.
INCONNU = 999999

ROLES = ('CLIENT', 'TRANSPORTER', 'MODERATOR', 'ADMIN')


class Ligne(NamedTuple):
    """Une route et les rôles qui ont le droit de l'appeler."""
    methode: str
    url: str
    autorises: tuple


MATRICE = [
    # --- Administration, un domaine par ligne ou presque -------------------
    Ligne('get', '/api/admin/stats/', ('ADMIN', 'MODERATOR')),                  # tableau de bord
    Ligne('get', '/api/admin/jobs/', ('ADMIN', 'MODERATOR')),                   # missions (lecture)
    Ligne('post', f'/api/admin/jobs/{INCONNU}/cancel/', ('ADMIN',)),            # missions (action)
    Ligne('patch', f'/api/admin/jobs/{INCONNU}/status/', ('ADMIN',)),
    Ligne('get', '/api/admin/users/', ('ADMIN', 'MODERATOR')),                  # comptes (lecture)
    Ligne('patch', f'/api/admin/users/{INCONNU}/suspend/', ('ADMIN',)),         # comptes (action)
    Ligne('get', '/api/admin/users/export/', ('ADMIN',)),                       # export CSV
    Ligne('get', '/api/admin/audit-log/', ('ADMIN',)),                          # journal d'audit
    Ligne('get', '/api/trust/admin/verifications/', ('ADMIN', 'MODERATOR')),    # KYC
    Ligne('get', f'/api/trust/admin/verifications/{INCONNU}/documents/', ('ADMIN', 'MODERATOR')),
    Ligne('get', '/api/admin/disputes/', ('ADMIN', 'MODERATOR')),               # litiges
    Ligne('post', f'/api/admin/disputes/{INCONNU}/investigate/', ('ADMIN', 'MODERATOR')),
    Ligne('get', '/api/admin/escrow/', ('ADMIN',)),                             # paiements
    Ligne('get', '/api/admin/commission/debts/', ('ADMIN',)),
    Ligne('post', f'/api/admin/commission/transporters/{INCONNU}/settle/', ('ADMIN',)),
    Ligne('get', '/api/admin/reviews/', ('ADMIN', 'MODERATOR')),                # avis
    Ligne('patch', f'/api/admin/reviews/{INCONNU}/visibility/', ('ADMIN', 'MODERATOR')),
    # --- Portefeuille --------------------------------------------------------
    Ligne('get', f'{V1}/wallet/', ('TRANSPORTER',)),
    Ligne('get', f'{V1}/client/wallet/', ('CLIENT',)),
    # --- Trajet retour : publier, répondre, réserver, exécuter ---------------
    Ligne('post', f'{V1}/jobs/return-trip/', ('TRANSPORTER',)),
    Ligne('get', f'{V1}/trip-requests/received/', ('TRANSPORTER',)),
    Ligne('post', f'{V1}/trip-requests/{INCONNU}/respond/', ('TRANSPORTER',)),
    Ligne('get', f'{V1}/trip-requests/my/', ('CLIENT',)),
    Ligne('post', f'{V1}/trip-requests/{INCONNU}/accept-counter/', ('CLIENT',)),
    Ligne('post', f'{V1}/jobs/{INCONNU}/book-return/', ('CLIENT',)),
    Ligne('post', f'{V1}/jobs/{INCONNU}/confirm-start/', ('TRANSPORTER',)),
    Ligne('post', f'{V1}/jobs/{INCONNU}/complete/', ('TRANSPORTER',)),
    Ligne('post', f'{V1}/jobs/{INCONNU}/transporter-cancel/', ('TRANSPORTER',)),
    Ligne('post', f'{V1}/jobs/{INCONNU}/client-cancel/', ('CLIENT',)),
    Ligne('get', f'{V1}/jobs/{INCONNU}/', ('CLIENT', 'TRANSPORTER')),
    # --- Pièces KYC du transporteur -----------------------------------------
    Ligne('get', f'{V1}/trust/documents/', ('TRANSPORTER',)),
]


def _appeler(api, ligne):
    """Appelle la route de la ligne, sans corps utile."""
    return getattr(api, ligne.methode)(ligne.url, {}, format='json')


class MatriceDesRolesTests(APITestCase):
    """Chaque ligne de MATRICE, pour chaque profil."""

    def setUp(self):
        # Les plafonds de débit comptent dans le cache, partagé entre les tests.
        cache.clear()
        self.comptes = {
            role: User.objects.create_user(
                username=f'matrice_{role.lower()}', email=f'{role.lower()}@matrice.tn',
                password='SecurePass123!', role=role,
            )
            for role in ROLES
        }
        # Un transporteur non vérifié reçoit 403 KYC_REQUIRED sur les routes où
        # il s'engage : ce refus-là n'est pas une affaire de rôle.
        verify_transporter(self.comptes['TRANSPORTER'])

    def test_visiteur_non_connecte_recoit_401_partout(self):
        for ligne in MATRICE:
            with self.subTest(route=ligne.url, methode=ligne.methode):
                reponse = _appeler(APIClient(), ligne)
                self.assertEqual(reponse.status_code, 401)

    def test_role_exclu_recoit_403(self):
        for ligne in MATRICE:
            for role in ROLES:
                if role in ligne.autorises:
                    continue
                with self.subTest(route=ligne.url, methode=ligne.methode, role=role):
                    self.client.force_authenticate(user=self.comptes[role])
                    reponse = _appeler(self.client, ligne)
                    self.assertEqual(reponse.status_code, 403)

    def test_role_admis_passe_le_controle_sans_erreur_serveur(self):
        for ligne in MATRICE:
            for role in ligne.autorises:
                with self.subTest(route=ligne.url, methode=ligne.methode, role=role):
                    self.client.force_authenticate(user=self.comptes[role])
                    reponse = _appeler(self.client, ligne)
                    # Peu importe la suite (200, 400 faute de données, 404 faute
                    # d'objet) : le rôle a passé la porte, et rien n'a planté.
                    self.assertNotIn(reponse.status_code, (401, 403))
                    self.assertLess(reponse.status_code, 500)


# --------------------------------------------------------------------------
# Filet : toutes les routes d'administration, trouvées dans la configuration
# --------------------------------------------------------------------------

# La connexion à l'administration est ouverte par nature : c'est elle qui
# vérifie le mot de passe et le rôle. Elle a ses propres tests.
ROUTES_ADMIN_PUBLIQUES = ('auth/admin/login/',)

METHODES = ('get', 'post', 'put', 'patch', 'delete')


def _valeur(parametre):
    """Valeur d'essai pour un paramètre d'URL (`<int:pk>`, `<str:nom>`…)."""
    return str(INCONNU) if parametre.group(1) == 'int' else 'inconnu'


def routes_admin(motifs=None, prefixe=''):
    """Chemins de toutes les routes d'API contenant « admin/ », paramètres remplis."""
    if motifs is None:
        motifs = get_resolver().url_patterns
    chemins = []
    for motif in motifs:
        chemin = prefixe + str(motif.pattern)
        if isinstance(motif, URLResolver):
            chemins += routes_admin(motif.url_patterns, chemin)
        elif isinstance(motif, URLPattern) and chemin.startswith('api/') and 'admin/' in chemin:
            chemins.append('/' + re.sub(r'<(?:(\w+):)?\w+>', _valeur, chemin))
    return chemins


class FiletDesRoutesAdminTests(APITestCase):
    """Aucune route d'administration ne répond à un client ou à un visiteur."""

    def setUp(self):
        cache.clear()
        self.routes_fermees = [
            chemin for chemin in routes_admin()
            if not chemin.endswith(ROUTES_ADMIN_PUBLIQUES)
        ]

    def test_le_parcours_trouve_bien_les_routes_admin(self):
        # Garde-fou du filet lui-même : s'il ne trouvait plus rien, les deux
        # tests suivants passeraient sans rien vérifier.
        self.assertGreaterEqual(len(self.routes_fermees), 40, self.routes_fermees)
        self.assertIn('/api/admin/stats/', self.routes_fermees)
        self.assertIn('/api/v1/trust/admin/verifications/', self.routes_fermees)
        self.assertIn(f'/api/admin/users/{INCONNU}/suspend/', self.routes_fermees)

    def test_un_client_connecte_recoit_403_sur_toute_route_admin(self):
        client = User.objects.create_user(
            username='filet_client', email='client@filet.tn',
            password='SecurePass123!', role='CLIENT',
        )
        self.client.force_authenticate(user=client)
        # Le contrôle du rôle passe avant le choix de la méthode et avant la
        # recherche de l'objet : la réponse est 403, jamais 404 ni 405.
        for chemin in self.routes_fermees:
            for methode in METHODES:
                with self.subTest(route=chemin, methode=methode):
                    reponse = getattr(self.client, methode)(chemin, {}, format='json')
                    self.assertEqual(reponse.status_code, 403)

    def test_un_transporteur_connecte_recoit_403_sur_toute_route_admin(self):
        transporteur = User.objects.create_user(
            username='filet_transporteur', email='transporteur@filet.tn',
            password='SecurePass123!', role='TRANSPORTER',
        )
        self.client.force_authenticate(user=transporteur)
        for chemin in self.routes_fermees:
            with self.subTest(route=chemin):
                self.assertEqual(self.client.get(chemin).status_code, 403)

    def test_un_visiteur_recoit_401_sur_toute_route_admin(self):
        for chemin in self.routes_fermees:
            with self.subTest(route=chemin):
                self.assertEqual(self.client.get(chemin).status_code, 401)


class JetonOrdinaireSurRoutesAdminTests(APITestCase):
    """Le jeton de la connexion ordinaire face aux routes d'administration."""

    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_user(
            username='jeton_admin', email='admin@jeton.tn',
            password='SecurePass123!', role='ADMIN',
        )

    # DÉFAUT (audit du 25/12/2026, priorité 2) : users/authentication_admin.py
    # définit AdminJWTAuthentication (jeton marqué `is_admin`, session
    # d'administration vérifiée et révocable, durée courte), mais aucune vue ne
    # l'utilise. Les routes d'administration acceptent donc le jeton de la
    # connexion ordinaire (`auth/login/`), qui échappe au plafond de tentatives
    # strict, à la durée courte et à la révocation de `auth/admin/logout/`.
    # Retirer @expectedFailure une fois les vues admin branchées dessus.
    @expectedFailure
    def test_jeton_de_la_connexion_ordinaire_refuse_sur_une_route_admin(self):
        connexion = self.client.post(f'{V1}/auth/login/', {
            'email': 'admin@jeton.tn', 'password': 'SecurePass123!',
        }, format='json')
        self.assertEqual(connexion.status_code, 200, connexion.data)
        jeton = connexion.data['tokens']['access']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {jeton}')
        reponse = self.client.get('/api/admin/stats/')

        self.assertIn(reponse.status_code, (401, 403))
