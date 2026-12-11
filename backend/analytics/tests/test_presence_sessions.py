"""Présence (écriture limitée à une toutes les 30 s) et session unique."""
from datetime import timedelta

from django.test import TestCase
from django.utils import timezone

from analytics import services
from analytics.models import UserSession

from .outils import creer_session, creer_utilisateur


class PresenceTests(TestCase):
    def setUp(self):
        self.user = creer_utilisateur('leila')

    def test_premiere_visite_ecrit_la_presence(self):
        self.assertTrue(services.update_user_presence(self.user))
        self.user.refresh_from_db()
        self.assertIsNotNone(self.user.last_seen_at)

    def test_deuxieme_visite_immediate_est_freinee(self):
        services.update_user_presence(self.user)
        self.assertFalse(services.update_user_presence(self.user))

    def test_visite_apres_le_delai_ecrit_de_nouveau(self):
        ancien = timezone.now() - timedelta(seconds=services.PRESENCE_THROTTLE_SECONDS + 1)
        type(self.user).objects.filter(pk=self.user.pk).update(last_seen_at=ancien)
        self.assertTrue(services.update_user_presence(self.user))

    def test_en_ligne_seulement_dans_la_fenetre(self):
        self.assertFalse(services.is_user_online(self.user))
        self.user.last_seen_at = timezone.now()
        self.assertTrue(services.is_user_online(self.user))
        self.user.last_seen_at = timezone.now() - timedelta(seconds=services.ONLINE_THRESHOLD_SECONDS + 5)
        self.assertFalse(services.is_user_online(self.user))

    def test_compte_des_connectes_par_role(self):
        transporteur = creer_utilisateur('mehdi', role='TRANSPORTER')
        absent = creer_utilisateur('sami')
        maintenant = timezone.now()
        type(self.user).objects.filter(pk__in=[self.user.pk, transporteur.pk]).update(last_seen_at=maintenant)
        type(self.user).objects.filter(pk=absent.pk).update(last_seen_at=maintenant - timedelta(hours=1))

        self.assertEqual(services.get_online_users_count(), 2)
        self.assertEqual(services.get_online_users_count('TRANSPORTER'), 1)
        self.assertEqual(services.get_online_users_by_role(), {'CLIENT': 1, 'TRANSPORTER': 1})


class SessionTests(TestCase):
    def setUp(self):
        self.user = creer_utilisateur('leila')

    def test_session_active_reutilisee(self):
        premiere = services.get_or_create_session(self.user)
        seconde = services.get_or_create_session(self.user)
        self.assertEqual(premiere.pk, seconde.pk)
        self.assertEqual(UserSession.objects.filter(user=self.user).count(), 1)

    def test_session_expiree_fermee_puis_remplacee(self):
        vieille = creer_session(self.user)
        expiree = timezone.now() - timedelta(minutes=services.SESSION_TIMEOUT_MINUTES + 5)
        UserSession.objects.filter(pk=vieille.pk).update(
            started_at=expiree - timedelta(minutes=10), last_activity_at=expiree,
        )

        nouvelle = services.get_or_create_session(self.user)

        self.assertNotEqual(nouvelle.pk, vieille.pk)
        vieille.refresh_from_db()
        # La durée d'une session fermée va du début à la dernière activité.
        self.assertEqual(vieille.duration_seconds, 600)
        self.assertEqual(vieille.ended_at, vieille.last_activity_at)
        # Règle : une seule session ouverte par utilisateur.
        self.assertEqual(UserSession.objects.filter(user=self.user, ended_at__isnull=True).count(), 1)

    def test_fermer_toutes_les_sessions(self):
        creer_session(self.user)
        creer_session(self.user)
        self.assertEqual(services.close_all_user_sessions(self.user), 2)
        self.assertEqual(services.close_all_user_sessions(self.user), 0)
