"""Inscription : e-mail déjà pris, téléphone, messages en français."""
from unittest.mock import patch

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

User = get_user_model()


class InscriptionTests(APITestCase):
    def setUp(self):
        # La limite d'essais a ses propres tests ; ici on enchaîne les refus.
        libre = patch('users.views.auth.RegisterView.throttle_classes', [])
        libre.start()
        self.addCleanup(libre.stop)
        self.leila = User.objects.create_user(
            username='leila', email='leila@test.tn', password='x', role='CLIENT',
            phone='+21620111222')

    def _inscrire(self, **champs):
        return self.client.post('/api/auth/register/', {
            'email': 'sami@test.tn', 'phone': '+216 98 765 432', 'role': 'CLIENT',
            'password': 'Trajet-Sfax-88', 'password_confirm': 'Trajet-Sfax-88',
            'first_name': 'Sami', 'last_name': 'Ben Ali', **champs}, format='json')

    def test_inscription_nettoie_le_numero(self):
        self.assertEqual(self._inscrire(email='Sami@Test.tn').status_code, 201)
        self.assertEqual(User.objects.get(email='sami@test.tn').phone, '+21698765432')

    def test_e_mail_deja_pris_quelle_que_soit_la_casse(self):
        for email in ('leila@test.tn', 'LEILA@test.tn', 'Leila@Test.TN'):
            reponse = self._inscrire(email=email)
            self.assertEqual(reponse.status_code, 400)
            self.assertEqual(reponse.data['email'], ['Cette adresse e-mail est déjà utilisée.'])

    def test_telephone_deja_pris_quelle_que_soit_l_ecriture(self):
        for phone in ('+21620111222', '20111222', '0021620111222', '20 111 222'):
            reponse = self._inscrire(phone=phone)
            self.assertEqual(reponse.status_code, 400, phone)
            self.assertIn('déjà utilisé', reponse.data['phone'][0])

    def test_telephone_impossible(self):
        for phone in ('abc', '123', '+', '2011122a', '٢٠١١١٢٢٢'):
            reponse = self._inscrire(phone=phone)
            self.assertEqual(reponse.status_code, 400, phone)
            self.assertIn('invalide', reponse.data['phone'][0])

    def test_mot_de_passe_faible_en_francais(self):
        reponse = self._inscrire(password='12345', password_confirm='12345')
        self.assertIn('mot de passe', ' '.join(reponse.data['password']).lower())

    def test_profil_garder_son_numero_ou_en_prendre_un_autre(self):
        User.objects.create_user(username='x', email='x@test.tn', password='x', phone='+21699999999')
        self.client.force_authenticate(self.leila)

        def modifier(phone):
            return self.client.put('/api/auth/profile/', {'phone': phone}, format='json').status_code
        self.assertEqual(modifier('20 111 222'), 200)
        self.assertEqual(modifier('99999999'), 400)
        self.assertEqual(modifier('abc'), 400)
