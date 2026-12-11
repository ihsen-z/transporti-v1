"""Score d'engagement : barème, plafonds du jour, érosion, segments."""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from analytics import services
from analytics.models import DailyEngagementScore

from .outils import creer_session, creer_utilisateur

User = get_user_model()


class ScoreEngagementTests(TestCase):
    def setUp(self):
        self.user = creer_utilisateur('leila')
        self.aujourdhui = timezone.localdate()

    def test_bareme_additionne(self):
        services.record_engagement_action(self.user, 'login')
        services.record_engagement_action(self.user, 'job_create')
        services.record_engagement_action(self.user, 'payment_completed')
        attendu = sum(services.ENGAGEMENT_WEIGHTS[a] for a in ('login', 'job_create', 'payment_completed'))
        self.assertEqual(services.get_user_engagement_score(self.user), attendu)

    def test_action_inconnue_refusee(self):
        with self.assertRaises(ValueError):
            services.record_engagement_action(self.user, 'danse')

    def test_plafond_du_jour(self):
        plafond = services.ENGAGEMENT_DAILY_CAPS['job_create']
        for _ in range(plafond):
            self.assertIsNotNone(services.record_engagement_action(self.user, 'job_create'))
        # Au-delà du plafond, l'action n'est plus comptée.
        self.assertIsNone(services.record_engagement_action(self.user, 'job_create'))
        self.assertEqual(
            services.get_user_engagement_score(self.user),
            plafond * services.ENGAGEMENT_WEIGHTS['job_create'],
        )

    def test_plafond_propre_a_chaque_jour(self):
        hier = self.aujourdhui - timedelta(days=1)
        for _ in range(services.ENGAGEMENT_DAILY_CAPS['job_create']):
            services.record_engagement_action(self.user, 'job_create', hier)
        self.assertIsNotNone(services.record_engagement_action(self.user, 'job_create'))

    def test_score_nul_sans_activite(self):
        self.assertEqual(services.get_user_engagement_score(self.user), 0)

    def test_classement_des_plus_engages(self):
        autre = creer_utilisateur('mehdi', role='TRANSPORTER')
        services.record_engagement_action(self.user, 'login')
        services.record_engagement_action(autre, 'payment_completed')
        classement = services.get_top_engaged_users()
        self.assertEqual([s.user_id for s in classement], [autre.pk, self.user.pk])
        self.assertEqual(len(services.get_top_engaged_users(role='CLIENT')), 1)


class ErosionTests(TestCase):
    def setUp(self):
        self.user = creer_utilisateur('leila')
        self.aujourdhui = timezone.localdate()
        DailyEngagementScore.objects.create(
            user=self.user, date=self.aujourdhui - timedelta(days=10), total_score=50,
        )

    def test_pas_d_erosion_si_actif_recemment(self):
        creer_session(self.user, jours=2)
        self.assertEqual(services.apply_engagement_decay(self.user), 0)

    def test_erosion_de_vingt_pour_cent_apres_une_semaine(self):
        self.assertEqual(services.apply_engagement_decay(self.user), 10)
        self.assertEqual(services.get_user_engagement_score(self.user, self.aujourdhui), 40)

    def test_rien_a_eroder(self):
        DailyEngagementScore.objects.all().delete()
        self.assertEqual(services.apply_engagement_decay(self.user), 0)


class SegmentsTests(TestCase):
    def setUp(self):
        self.user = creer_utilisateur('leila')

    def _vu_il_y_a(self, jours: int) -> None:
        self.user.last_seen_at = timezone.now() - timedelta(days=jours)

    def test_jamais_vu_compte_comme_inactif(self):
        self.assertTrue(services.is_at_risk_churn(self.user))
        self.assertTrue(services.is_inactive_30d(self.user))

    def test_seuils_sept_et_trente_jours(self):
        self._vu_il_y_a(1)
        self.assertFalse(services.is_at_risk_churn(self.user))
        self._vu_il_y_a(10)
        self.assertTrue(services.is_at_risk_churn(self.user))
        self.assertFalse(services.is_inactive_30d(self.user))
        self._vu_il_y_a(40)
        self.assertTrue(services.is_inactive_30d(self.user))

    def test_grand_utilisateur_seulement_avec_un_score(self):
        self.assertFalse(services.is_power_user(self.user))
        services.record_engagement_action(self.user, 'payment_completed')
        self.assertTrue(services.is_power_user(self.user))

    def test_grand_utilisateur_est_le_meilleur_du_jour(self):
        services.record_engagement_action(self.user, 'login')
        for i in range(10):
            autre = creer_utilisateur(f'autre{i}')
            services.record_engagement_action(autre, 'payment_completed')
        self.assertFalse(services.is_power_user(self.user))

    def test_client_jamais_transporteur_de_valeur(self):
        self.assertFalse(services.is_high_value_transporter(self.user))
        self.assertIsNone(services.get_user_segments(self.user)['is_high_value_transporter'])

    def test_transporteur_sans_offres_n_est_pas_de_valeur(self):
        transporteur = creer_utilisateur('mehdi', role='TRANSPORTER')
        self.assertFalse(services.is_high_value_transporter(transporteur))
        self.assertIs(services.get_user_segments(transporteur)['is_high_value_transporter'], False)
