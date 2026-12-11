"""Utilisateurs actifs (jour, semaine, mois), durées de session et cohortes."""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from analytics import services

from .outils import creer_session, creer_utilisateur

User = get_user_model()


class UtilisateursActifsTests(TestCase):
    def setUp(self):
        self.aujourdhui = timezone.localdate()
        self.client_a = creer_utilisateur('leila')
        self.client_b = creer_utilisateur('sami')
        self.transporteur = creer_utilisateur('mehdi', role='TRANSPORTER')
        # Deux sessions le même jour pour la même personne : comptée une fois.
        creer_session(self.client_a, duree=100)
        creer_session(self.client_a, duree=300)
        creer_session(self.transporteur, jours=3, duree=60)
        creer_session(self.client_b, jours=20)

    def test_actifs_du_jour_sans_doublon(self):
        self.assertEqual(services.get_dau(self.aujourdhui), 1)
        self.assertEqual(services.get_dau(self.aujourdhui, 'TRANSPORTER'), 0)

    def test_actifs_semaine_et_mois(self):
        self.assertEqual(services.get_wau(self.aujourdhui), 2)
        self.assertEqual(services.get_mau(self.aujourdhui), 3)
        self.assertEqual(services.get_mau(self.aujourdhui, 'CLIENT'), 2)

    def test_durees_de_session(self):
        self.assertEqual(services.get_avg_session_duration(self.aujourdhui), 200)
        self.assertEqual(services.get_sessions_per_user(self.aujourdhui), 2)
        debut = self.aujourdhui - timedelta(days=7)
        self.assertEqual(services.get_total_time_spent(self.client_a, debut, self.aujourdhui), 400)

    def test_jour_sans_activite_ne_divise_pas_par_zero(self):
        jour_vide = self.aujourdhui - timedelta(days=200)
        self.assertEqual(services.get_avg_session_duration(jour_vide), 0.0)
        self.assertEqual(services.get_sessions_per_user(jour_vide), 0.0)

    def test_resume_du_tableau_de_bord(self):
        resume = services.get_analytics_summary(self.aujourdhui)
        self.assertEqual(resume['date'], self.aujourdhui.isoformat())
        self.assertEqual(resume['activity']['dau'], 1)
        self.assertEqual(resume['activity']['dau_clients'], 1)
        self.assertEqual(resume['activity']['mau'], 3)
        self.assertEqual(resume['sessions']['avg_duration_seconds'], 200)


class CohortesTests(TestCase):
    def setUp(self):
        # Une cohorte inscrite il y a six semaines, un lundi.
        aujourdhui = timezone.localdate()
        self.lundi = aujourdhui - timedelta(days=aujourdhui.weekday()) - timedelta(weeks=6)
        self.revenu = creer_utilisateur('leila')
        self.perdu = creer_utilisateur('sami')
        self.admin = creer_utilisateur('admin', role='ADMIN')
        inscription = timezone.now() - timedelta(days=(aujourdhui - self.lundi).days)
        User.objects.filter(pk__in=[self.revenu.pk, self.perdu.pk, self.admin.pk]).update(date_joined=inscription)
        # « leila » revient la semaine suivante, « sami » jamais.
        creer_session(self.revenu, jours=(aujourdhui - self.lundi).days - 8)

    def test_cohorte_sans_le_personnel(self):
        cohorte = services.get_signup_cohort(self.lundi)
        self.assertCountEqual(cohorte, [self.revenu.pk, self.perdu.pk])

    def test_retention_a_sept_jours(self):
        self.assertEqual(services.get_cohort_retention_d7(self.lundi), 50.0)
        self.assertEqual(services.get_cohort_retention_d30(self.lundi), 0.0)

    def test_cohorte_vide(self):
        self.assertEqual(services.get_cohort_retention_d7(self.lundi - timedelta(weeks=40)), 0.0)

    def test_rapport_ne_calcule_pas_trop_tot(self):
        rapport = services.get_retention_report(weeks_back=8)
        self.assertEqual(len(rapport), 8)
        # Semaine en cours : trop tôt pour mesurer un retour.
        self.assertIsNone(rapport[0]['retention_d7'])
        self.assertIsNone(rapport[0]['retention_d30'])
        ligne = next(l for l in rapport if l['week_start'] == self.lundi.isoformat())
        self.assertEqual(ligne['cohort_size'], 2)
        self.assertEqual(ligne['retention_d7'], 50.0)


class JourLocalTests(TestCase):
    """
    « Aujourd'hui » est le jour de Tunis, pas celui d'UTC.

    Entre minuit et une heure à Tunis il est encore la veille en UTC : calculé
    en UTC, le tableau de bord ignorait toute l'activité de cette heure-là.
    """

    def test_activite_juste_apres_minuit_comptee_le_bon_jour(self):
        from datetime import datetime, timezone as tz
        from unittest import mock

        # 23 h 30 UTC le 10 = 0 h 30 à Tunis le 11.
        instant = datetime(2026, 12, 10, 23, 30, tzinfo=tz.utc)
        user = creer_utilisateur('nuit')
        with mock.patch('django.utils.timezone.now', return_value=instant):
            creer_session(user)
            self.assertEqual(services.get_dau(), 1)
            services.record_engagement_action(user, 'login')
            self.assertEqual(services.get_user_engagement_score(user), 1)
        self.assertEqual(services.get_dau(instant.date()), 0)
