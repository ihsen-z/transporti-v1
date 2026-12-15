"""
Push et e-mails dans la langue de la personne.

Un push s'affiche application fermée : l'application ne peut pas le traduire,
c'est au serveur de l'écrire en arabe. La notification en base, elle, garde son
texte français et sa clé.
"""
import re
from string import Formatter
from unittest import mock

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APITestCase

from notifications.email_gabarit import composer
from notifications.email_textes import COMMUN, TEXTES
from notifications.emails import send_transactional_email
from notifications.models import Notification
from notifications.services import notify
from notifications.traduction import nom_ville, traduire_en_arabe
from users.models import Profile

User = get_user_model()
ARABE = re.compile(r'[\u0600-\u06FF]')
RLM = '\u200F'


class TraductionTests(SimpleTestCase):
    def test_phrase_avec_villes_montant_et_prenom(self):
        titre, corps = traduire_en_arabe('x', 'x', {
            'i18n': 'REQUEST_RECEIVED', 'name': 'Leila B.', 'amount': '170.00',
            'from': 'Sousse', 'to': 'Tunis',
        })
        self.assertIn('170 د.ت', corps)
        self.assertNotIn('170.00', corps)
        self.assertIn('سوسة ← تونس', corps)
        # La phrase commence par un prénom latin : elle est ancrée à droite.
        self.assertTrue(corps.startswith(RLM + 'Leila B.'))
        self.assertNotIn('{{', titre + corps)

    def test_le_motif_est_cite(self):
        _, corps = traduire_en_arabe('x', 'x', {
            'i18n': 'JOB_CANCELLED_BY_ADMIN', 'from': 'Sfax', 'to': 'Tunis',
            'note': 'Panne du camion',
        })
        self.assertIn('السبب: Panne du camion', corps)

    def test_un_message_recu_garde_son_texte(self):
        titre, corps = traduire_en_arabe(
            'Nouveau message', 'Je suis en route', {'i18n': 'MESSAGE_RECEIVED', 'name': 'Youssef'})
        self.assertRegex(titre, ARABE)
        self.assertEqual(corps, 'Je suis en route')

    def test_sans_cle_connue_le_texte_recu_reste(self):
        for meta in ({}, {'i18n': 'INCONNUE'}, {'i18n': None}, {'i18n': 'note'}):
            self.assertEqual(traduire_en_arabe('Titre', 'Corps', meta), ('Titre', 'Corps'))

    def test_une_ville_s_ecrit_de_plusieurs_facons(self):
        self.assertEqual(nom_ville('Kef'), nom_ville('Le Kef'))
        self.assertEqual(nom_ville('Kebili'), nom_ville('Kébili'))
        self.assertEqual(nom_ville('Zone industrielle'), 'Zone industrielle')


class PushTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='l', email='l@test.tn', password='SecurePass123!', role='CLIENT')

    def _push(self):
        with mock.patch('notifications.push_service.send_push_notification') as envoi:
            notify(self.user, 'DISPUTE_OPENED', 'Litige ouvert', 'Un litige a été ouvert.',
                   {'job_id': 1, 'i18n': 'DISPUTE_OPENED'})
        return envoi.call_args.kwargs

    def test_push_en_arabe_base_en_francais(self):
        Profile.objects.create(user=self.user, language_pref='ar')
        push = self._push()
        self.assertRegex(push['title'], ARABE)
        self.assertRegex(push['body'], ARABE)
        self.assertEqual(Notification.objects.get().title, 'Litige ouvert')

    def test_push_en_francais_sans_preference(self):
        push = self._push()
        self.assertEqual(push['title'], 'Litige ouvert')
        self.assertEqual(push['body'], 'Un litige a été ouvert.')


class EmailTests(TestCase):
    CTX = {'platform_url': 'https://exemple.tn', 'support_email': 'support@exemple.tn'}

    def test_les_deux_langues_ont_les_memes_valeurs(self):
        """Une valeur oubliée dans une langue ferait perdre l'information."""
        self.assertEqual(COMMUN['fr'].keys(), COMMUN['ar'].keys())
        for cle, langues in TEXTES.items():
            valeurs = {
                langue: {nom for _, nom, _, _ in Formatter().parse(langues[langue]['corps']) if nom}
                for langue in ('fr', 'ar')
            }
            self.assertEqual(valeurs['fr'], valeurs['ar'], cle)
            self.assertEqual(langues['fr'].keys(), langues['ar'].keys(), cle)
            self.assertRegex(langues['ar']['corps'], ARABE, cle)

    def test_le_destinataire_arabophone_recoit_de_l_arabe(self):
        user = User.objects.create_user(
            username='a', email='a@test.tn', password='SecurePass123!', role='CLIENT')
        Profile.objects.create(user=user, language_pref='ar')
        self.assertTrue(send_transactional_email('welcome', 'A@test.tn', recipient_name='Leila'))
        message = mail.outbox[0]
        self.assertRegex(message.subject, ARABE)
        self.assertIn('مرحبا Leila،', message.body)
        self.assertIn('<html lang="ar" dir="rtl">', message.alternatives[0][0])

    def test_lien_et_mot_de_passe_seuls_sur_leur_ligne_en_arabe(self):
        lien = 'https://exemple.tn/reset-password?uid=a&token=b'
        _, brut, html = composer('password_reset', 'ar', {**self.CTX, 'reset_link': lien, 'mobile_link': ''})
        self.assertIn(lien, brut.split('\n'))
        self.assertIn('<div dir="ltr"><a href="https://exemple.tn/reset-password?uid=a&amp;token=b"', html)
        _, brut, html = composer('admin_password_reset', 'ar', {**self.CTX, 'temp_password': 'aB3!x?'})
        # Seul et sans caractère invisible : il sera copié-collé.
        self.assertIn('aB3!x?', brut.split('\n'))
        self.assertIn('<div dir="ltr">aB3!x?</div>', html)

    def test_une_ligne_sans_valeur_disparait(self):
        ctx = {**self.CTX, 'reset_link': 'https://exemple.tn/r', 'mobile_link': ''}
        self.assertNotIn('application mobile', composer('password_reset', 'fr', ctx)[1])
        ctx['mobile_link'] = 'transporti://r'
        self.assertIn('application mobile : transporti://r', composer('password_reset', 'fr', ctx)[1])
        self.assertNotIn('Raison', composer('verification_rejected', 'fr', {**self.CTX, 'reason': ''})[1])

    def test_le_html_saisi_par_une_personne_est_echappe(self):
        _, _, html = composer('account_warning', 'fr', {
            **self.CTX, 'recipient_name': '<img src=x>', 'reason': '<script>alert(1)</script>'})
        self.assertNotIn('<script>', html)
        self.assertNotIn('<img', html)

    def test_une_accolade_saisie_ne_casse_pas_l_envoi(self):
        _, brut, _ = composer('account_warning', 'fr', {**self.CTX, 'reason': 'propos {injurieux}'})
        self.assertIn('propos {injurieux}', brut)


class InscriptionTests(APITestCase):
    CORPS = {
        'email': 'nouveau@test.tn', 'phone': '+21620000001', 'role': 'CLIENT',
        'password': 'SecurePass123!', 'password_confirm': 'SecurePass123!',
        'first_name': 'Leila', 'last_name': 'B',
    }

    def test_la_bienvenue_suit_la_langue_de_l_ecran(self):
        r = self.client.post('/api/v1/auth/register/', {**self.CORPS, 'language_pref': 'ar'}, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(Profile.objects.get(user__email='nouveau@test.tn').language_pref, 'ar')
        self.assertRegex(mail.outbox[0].subject, ARABE)

    def test_une_ancienne_application_s_inscrit_toujours(self):
        r = self.client.post('/api/v1/auth/register/', self.CORPS, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertIn('Bienvenue', mail.outbox[0].subject)

    def test_changer_de_langue_par_le_profil(self):
        user = User.objects.create_user(
            username='p', email='p@test.tn', password='SecurePass123!', role='CLIENT',
            first_name='Leila')
        self.client.force_authenticate(user)
        r = self.client.put('/api/v1/auth/profile/', {'profile': {'language_pref': 'ar'}}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        user.refresh_from_db()
        self.assertEqual((user.profile.language_pref, user.first_name), ('ar', 'Leila'))
