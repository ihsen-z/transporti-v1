"""Le transporteur apprend le résultat de sa vérification, quel que soit l'écran."""
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from rest_framework.test import APITestCase

from logistics.tests.aides_commit import ClientQuiEnregistre
from notifications.models import Notification
from trust.models import TrustProfile, TrustVerificationRequest, VerificationDocument
from users.models import Profile

User = get_user_model()
PIECES = ('CIN_FRONT', 'CIN_BACK', 'LICENSE_FRONT', 'LICENSE_BACK', 'CARTE_GRISE_FRONT',
          'CARTE_GRISE_BACK', 'INSURANCE_FRONT', 'INSURANCE_BACK', 'SELFIE')


class ResultatDeVerificationTests(APITestCase):
    client_class = ClientQuiEnregistre

    def setUp(self):
        self.admin = User.objects.create_user(
            username='adm', email='adm@test.tn', password='x', role='ADMIN', is_staff=True)
        self.transporteur = User.objects.create_user(
            username='mehdi', email='mehdi@test.tn', password='x', role='TRANSPORTER')
        self.dossier = TrustProfile.objects.create(
            user=self.transporteur, verification_status='PENDING')
        self.pieces = [VerificationDocument.objects.create(
            profile=self.dossier, document_type=t, s3_key=t, encryption_iv='i', file_hash=t)
            for t in PIECES]
        self.client.force_authenticate(self.admin)
        # Les pièces de ce test n'ont pas de fichier : ce n'est pas son sujet.
        present = patch('trust.views.piece_presente', return_value=True)
        present.start()
        self.addCleanup(present.stop)

    def _juger(self, piece, **corps):
        reponse = self.client.patch(
            f'/api/trust/admin/documents/{piece.id}/review/', corps, format='json')
        self.assertEqual(reponse.status_code, 200, reponse.data)

    def _annonces(self, type_):
        return Notification.objects.filter(user=self.transporteur, type=type_)

    def test_accord_annonce_une_seule_fois_a_la_derniere_piece(self):
        for piece in self.pieces[:-1]:
            self._juger(piece, action='approve')
        self.assertEqual(mail.outbox, [])
        self._juger(self.pieces[-1], action='approve')
        self._juger(self.pieces[-1], action='approve')
        self.assertEqual(self._annonces('VERIFICATION_APPROVED').count(), 1)
        self.assertEqual([m.to for m in mail.outbox], [['mehdi@test.tn']])
        self.assertIn('/documents', mail.outbox[0].alternatives[0][0])

    def test_refus_d_une_piece_dit_laquelle_et_pourquoi(self):
        self._juger(self.pieces[2], action='reject', reason='Photo floue, à refaire')
        self.assertIn('Permis de conduire : Photo floue, à refaire', mail.outbox[0].body)
        self.assertEqual(self._annonces('VERIFICATION_REJECTED').count(), 1)

    def test_refus_en_arabe(self):
        Profile.objects.update_or_create(user=self.transporteur, defaults={'language_pref': 'ar'})
        self._juger(self.pieces[2], action='reject', reason='Photo floue, à refaire')
        self.assertIn('رخصة السياقة', mail.outbox[0].body)

    def test_decision_sur_le_dossier_entier(self):
        for route, type_, corps in (
            ('approve', 'VERIFICATION_APPROVED', {}),
            ('reject', 'VERIFICATION_REJECTED', {'reason': 'Dossier illisible, à renvoyer'}),
        ):
            mail.outbox = []
            demande = TrustVerificationRequest.objects.create(
                trust_profile=self.dossier, document_type='CIN_FRONT', document_file='x.jpg')
            reponse = self.client.post(
                f'/api/trust/admin/verifications/{demande.id}/{route}/', corps, format='json')
            self.assertEqual(reponse.status_code, 200, reponse.data)
            self.assertEqual(self._annonces(type_).count(), 1)
            self.assertEqual(len(mail.outbox), 1)
