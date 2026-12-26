"""
Aucun e-mail ne cite « transporti.tn » (audit du 25/12/2026) : ce domaine
appartient à une autre entreprise. L'adresse de contact vient du réglage
SUPPORT_EMAIL ; sans lui, la ligne de contact n'est pas affichée.
"""
from django.core import mail
from django.test import SimpleTestCase, TestCase, override_settings

from notifications.email_gabarit import composer
from notifications.email_textes import COMMUN, TEXTES
from notifications.emails import send_transactional_email

DOMAINE_INTERDIT = 'transporti.tn'
LOCMEM = 'django.core.mail.backends.locmem.EmailBackend'


class GabaritSansAdresseTests(SimpleTestCase):
    """Tous les modèles, dans les deux langues, sans passer par l'envoi."""

    def _rendus(self, support: str):
        ctx = {'platform_url': 'https://exemple.test', 'support_email': support,
               'recipient_name': 'Amine'}
        for cle in TEXTES:
            for langue in COMMUN:
                yield cle, langue, composer(cle, langue, ctx)

    def test_sans_adresse_pas_de_ligne_de_contact(self):
        for cle, langue, (sujet, brut, html) in self._rendus(''):
            for texte in (sujet, brut, html):
                self.assertNotIn(DOMAINE_INTERDIT, texte, f'{cle}/{langue}')
            self.assertNotIn(COMMUN[langue]['support'], brut, f'{cle}/{langue}')
            self.assertNotIn(' · ', html, f'{cle}/{langue}')

    def test_avec_adresse_elle_apparait(self):
        for cle, langue, (_, brut, html) in self._rendus('aide@exemple.test'):
            self.assertIn(COMMUN[langue]['support'] + 'aide@exemple.test', brut, f'{cle}/{langue}')
            self.assertIn('aide@exemple.test', html, f'{cle}/{langue}')


@override_settings(EMAIL_BACKEND=LOCMEM)
class EnvoiTests(TestCase):

    def _envoyer(self):
        self.assertTrue(send_transactional_email(
            'welcome', 'amine@exemple.test', recipient_name='Amine'))
        return mail.outbox[-1]

    def _tout_le_message(self, message) -> str:
        html = message.alternatives[0][0]
        return '\n'.join([message.subject, message.body, html, message.from_email])

    @override_settings(SUPPORT_EMAIL='', DEFAULT_FROM_EMAIL='noreply@localhost')
    def test_sans_reglage_aucune_adresse_du_domaine_interdit(self):
        self.assertNotIn(DOMAINE_INTERDIT, self._tout_le_message(self._envoyer()))

    @override_settings(SUPPORT_EMAIL='aide@exemple.test',
                       DEFAULT_FROM_EMAIL='Transporti <contact@exemple.test>')
    def test_avec_reglage_l_adresse_et_l_expediteur_suivent(self):
        message = self._envoyer()
        self.assertIn('aide@exemple.test', message.body)
        self.assertIn('aide@exemple.test', message.alternatives[0][0])
        self.assertEqual(message.from_email, 'Transporti <contact@exemple.test>')


class ReglagesParDefautTests(SimpleTestCase):

    def test_les_defauts_du_code_ne_citent_pas_le_domaine(self):
        # Lecture du fichier : la valeur chargée dépend de l'environnement du poste.
        from pathlib import Path
        from django.conf import settings
        source = (Path(settings.BASE_DIR) / 'transporti_core' / 'settings.py').read_text('utf-8')
        lignes = [l for l in source.splitlines()
                  if DOMAINE_INTERDIT in l and not l.lstrip().startswith('#')]
        self.assertEqual(lignes, [])
