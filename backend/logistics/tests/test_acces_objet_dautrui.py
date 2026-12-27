"""
Accès à l'objet d'un autre — audit du 25/12/2026 (priorité 2).

Les contrôles de rôle disent « un client peut appeler cette route ». Ils ne
disent pas « ce client peut toucher CET objet ». Ce fichier vérifie le second
point : deux missions sans rapport (A et B), chacune avec son client et son
transporteur, et les gens de la mission A qui essaient d'atteindre ce qui
appartient à la mission B — litige, notification, appareil, pièces KYC, avis,
détail, contrat, messagerie.

Attendu partout : un refus (403 ou 404 selon la vue), et rien de modifié en
base. Là où le code annonce une réponse neutre (le même corps que pour un
identifiant qui n'existe pas), le test compare les deux réponses.

Les réglages REST réels sont gardés ; le cache est vidé pour que les plafonds
de débit ne dépendent pas des tests passés avant.
"""
from datetime import timedelta
from decimal import Decimal
from unittest import expectedFailure

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from logistics.models import JobEvent, TransportJob
from logistics.tests.test_parcours_retour import V1
from messaging.models import Conversation, Message
from notifications.models import DeviceToken, Notification
from payments.models import Booking
from reviews.models import Review
from support.models import Dispute
from trust.models import TrustProfile, VerificationDocument, VerificationStatus

User = get_user_model()

# Identifiant qui n'existe pas, pour comparer avec « l'objet d'un autre ».
INCONNU = 999999


def creer_mission_en_cours(suffixe):
    """Une mission complète, jouée par l'API : client, transporteur vérifié,
    trajet retour réservé en espèces puis démarré (IN_PROGRESS).

    Renvoie (client, transporteur, trajet).
    """
    client = User.objects.create_user(
        username=f'client_{suffixe}', email=f'client_{suffixe}@test.tn',
        password='SecurePass123!', role='CLIENT', first_name='Client', last_name=suffixe.upper(),
    )
    transporteur = User.objects.create_user(
        username=f'transporteur_{suffixe}', email=f'transporteur_{suffixe}@test.tn',
        password='SecurePass123!', role='TRANSPORTER',
        first_name='Transporteur', last_name=suffixe.upper(),
    )
    TrustProfile.objects.create(
        user=transporteur, verification_status=VerificationStatus.VERIFIED,
        verified_at=timezone.now(), trust_score=80,
    )
    trajet = TransportJob.objects.create(
        owner=transporteur, status='PUBLISHED', job_type='TRANSPORT', is_return_trip=True,
        pickup_address=f'Entrepôt {suffixe}, Sfax', pickup_governorate='Sfax',
        dropoff_address=f'Domicile {suffixe}, Tunis', dropoff_governorate='Tunis',
        scheduled_time=timezone.now() + timedelta(days=2),
        available_capacity='3 tonnes', price_tnd_min=Decimal('150.00'),
    )

    api = APIClient()
    api.force_authenticate(user=client)
    demande = api.post(f'{V1}/jobs/{trajet.id}/requests/', {
        'description': 'Deux palettes de carrelage',
        'proposed_price': '200.00', 'payment_method': 'COD',
    }, format='json')
    assert demande.status_code == 201, demande.data

    api.force_authenticate(user=transporteur)
    # La notification d'acceptation part après l'enregistrement : on la joue.
    with APITestCase.captureOnCommitCallbacks(execute=True):
        accord = api.post(
            f'{V1}/trip-requests/{demande.data["request"]["id"]}/respond/',
            {'action': 'accept'}, format='json',
        )
    assert accord.status_code == 200, accord.data
    depart = api.post(f'{V1}/jobs/{trajet.id}/confirm-start/')
    assert depart.status_code == 200, depart.data

    trajet.refresh_from_db()
    return client, transporteur, trajet


@override_settings(PAYMENT_GATEWAY='SANDBOX')
class AccesObjetDAutruiTests(APITestCase):
    """Les gens de la mission A face aux objets de la mission B."""

    @classmethod
    def setUpTestData(cls):
        cache.clear()
        cls.client_a, cls.transporteur_a, cls.trajet_a = creer_mission_en_cours('a')
        cls.client_b, cls.transporteur_b, cls.trajet_b = creer_mission_en_cours('b')

        # Ce que la mission B possède et que A ne doit pas atteindre.
        api = APIClient()
        api.force_authenticate(user=cls.client_b)
        message = api.post(
            f'{V1}/jobs/{cls.trajet_b.id}/messages/',
            {'content': 'Je serai sur place à 9 h, appelez au portail.'}, format='json',
        )
        assert message.status_code == 201, message.data
        litige = api.post(f'{V1}/disputes/', {
            'job_id': cls.trajet_b.id, 'reason': 'LATE_DELIVERY',
            'description': 'Le transporteur a plus de trois heures de retard.',
        }, format='json')
        assert litige.status_code == 201, litige.data
        appareil = api.post(f'{V1}/notifications/devices/register/', {
            'platform': 'ANDROID', 'token': 'ExponentPushToken[appareil-de-b]',
        }, format='json')
        assert appareil.status_code == 201, appareil.data

        cls.litige_b = Dispute.objects.get(job=cls.trajet_b)
        cls.appareil_b = DeviceToken.objects.get(user=cls.client_b)
        # Notification reçue par le client B quand sa demande a été acceptée.
        cls.notification_b = Notification.objects.filter(user=cls.client_b, is_read=False).first()
        assert cls.notification_b is not None
        cls.piece_b = VerificationDocument.objects.create(
            profile=cls.transporteur_b.trust_profile, document_type='CIN_FRONT',
            s3_key=f'verification_docs/{cls.transporteur_b.id}/cin_recto.jpg',
            encryption_iv='', file_hash='',
        )

    def setUp(self):
        cache.clear()

    def _en_tant_que(self, user):
        self.client.force_authenticate(user=user)

    # ---------------------------------------------------------------- litige

    def test_le_litige_d_autrui_n_est_pas_dans_ma_liste(self):
        for intrus in (self.client_a, self.transporteur_a):
            with self.subTest(intrus=intrus.username):
                self._en_tant_que(intrus)
                reponse = self.client.get(f'{V1}/disputes/my/')
                self.assertEqual(reponse.status_code, 200)
                self.assertEqual(reponse.data['results'], [])

    def test_la_mission_d_autrui_n_est_pas_proposee_pour_un_litige(self):
        self._en_tant_que(self.client_a)
        reponse = self.client.get(f'{V1}/disputes/eligible-jobs/')
        self.assertEqual(reponse.status_code, 200)
        self.assertNotIn(self.trajet_b.id, [mission['id'] for mission in reponse.data])

    def test_lire_ou_trancher_le_litige_d_autrui_est_refuse(self):
        # Seules les routes d'administration lisent ou modifient un litige.
        base = f'/api/admin/disputes/{self.litige_b.id}'
        tentatives = [
            ('get', f'{base}/', {}),
            ('post', f'{base}/investigate/', {}),
            ('post', f'{base}/resolve/', {'resolution_notes': 'Clos par un tiers',
                                          'resolution_outcome': 'NONE'}),
            ('post', f'{base}/reject/', {'resolution_notes': 'Clos par un tiers'}),
        ]
        for intrus in (self.client_a, self.transporteur_a):
            self._en_tant_que(intrus)
            for methode, url, corps in tentatives:
                with self.subTest(intrus=intrus.username, url=url):
                    reponse = getattr(self.client, methode)(url, corps, format='json')
                    self.assertEqual(reponse.status_code, 403)

        self.litige_b.refresh_from_db()
        self.assertEqual(self.litige_b.status, 'OPEN')
        self.assertEqual(self.litige_b.resolution_notes or '', '')

    def test_ouvrir_un_litige_sur_la_mission_d_autrui_est_refuse(self):
        # Le litige de B est d'abord clos : seul le fait d'être un tiers peut
        # encore expliquer le refus (pas « un litige est déjà ouvert »).
        Dispute.objects.filter(id=self.litige_b.id).update(status='REJECTED')
        self._en_tant_que(self.client_a)

        reponse = self.client.post(f'{V1}/disputes/', {
            'job_id': self.trajet_b.id, 'reason': 'FRAUD',
            'description': 'Litige ouvert par quelqu\'un qui n\'y est pour rien.',
        }, format='json')

        self.assertEqual(reponse.status_code, 400, reponse.data)
        self.assertEqual(Dispute.objects.filter(job=self.trajet_b).count(), 1)

    # ---------------------------------------------------------- notification

    def test_marquer_lue_la_notification_d_autrui_repond_comme_si_elle_n_existait_pas(self):
        self._en_tant_que(self.client_a)

        reponse = self.client.post(f'{V1}/notifications/{self.notification_b.id}/read/')
        inexistante = self.client.post(f'{V1}/notifications/{INCONNU}/read/')

        self.assertEqual(reponse.status_code, 404)
        self.assertEqual(reponse.data, inexistante.data)
        self.notification_b.refresh_from_db()
        self.assertFalse(self.notification_b.is_read)

    def test_lire_la_notification_d_autrui_est_refuse(self):
        self._en_tant_que(self.client_a)
        reponse = self.client.get(f'{V1}/notifications/{self.notification_b.id}/')
        self.assertEqual(reponse.status_code, 404)

    def test_tout_marquer_comme_lu_ne_touche_que_mes_notifications(self):
        self._en_tant_que(self.client_a)

        reponse = self.client.post(f'{V1}/notifications/read-all/')

        self.assertEqual(reponse.status_code, 200)
        self.assertFalse(Notification.objects.filter(user=self.client_a, is_read=False).exists())
        self.notification_b.refresh_from_db()
        self.assertFalse(self.notification_b.is_read)

    # -------------------------------------------------------------- appareil

    def test_supprimer_l_appareil_d_autrui_repond_comme_s_il_n_existait_pas(self):
        self._en_tant_que(self.client_a)

        reponse = self.client.delete(f'{V1}/notifications/devices/{self.appareil_b.token}/')
        inexistant = self.client.delete(f'{V1}/notifications/devices/ExponentPushToken[inconnu]/')

        self.assertEqual(reponse.status_code, 404)
        self.assertEqual(reponse.data, inexistant.data)
        self.appareil_b.refresh_from_db()
        self.assertTrue(self.appareil_b.is_active)

    def test_la_liste_des_appareils_ne_montre_que_les_miens(self):
        self._en_tant_que(self.client_a)
        reponse = self.client.get(f'{V1}/notifications/devices/')
        self.assertEqual(reponse.status_code, 200)
        self.assertEqual(reponse.data, [])

    # ------------------------------------------------------------ pièces KYC

    def test_les_pieces_kyc_d_un_autre_transporteur_ne_sont_pas_dans_ma_liste(self):
        self._en_tant_que(self.transporteur_a)
        reponse = self.client.get(f'{V1}/trust/documents/')
        self.assertEqual(reponse.status_code, 200)
        self.assertEqual(reponse.data, [])

    def test_obtenir_le_lien_d_une_piece_kyc_d_autrui_est_refuse(self):
        # Le lien signé d'une pièce n'est remis qu'à son propriétaire
        # (`trust/documents/`) ou à l'administration (routes ci-dessous).
        profil_b = self.transporteur_b.trust_profile.id
        tentatives = [
            ('get', f'{V1}/trust/admin/verifications/{profil_b}/documents/'),
            ('patch', f'{V1}/trust/admin/documents/{self.piece_b.id}/review/'),
            ('get', f'{V1}/trust/admin/verifications/'),
            ('get', f'{V1}/trust/admin/profiles/'),
        ]
        for intrus in (self.client_a, self.transporteur_a):
            self._en_tant_que(intrus)
            for methode, url in tentatives:
                with self.subTest(intrus=intrus.username, url=url):
                    reponse = getattr(self.client, methode)(url, {'action': 'approve'}, format='json')
                    self.assertEqual(reponse.status_code, 403)
                    self.assertNotIn('fichiers/', str(reponse.content))

        self.piece_b.refresh_from_db()
        self.assertFalse(self.piece_b.is_valid)
        self.assertIsNone(self.piece_b.reviewed_at)

    # ------------------------------------------------------------------ avis

    def test_poster_un_avis_sur_la_mission_d_autrui_est_refuse(self):
        TransportJob.objects.filter(id=self.trajet_b.id).update(status='COMPLETED')

        for intrus in (self.client_a, self.transporteur_a):
            with self.subTest(intrus=intrus.username):
                self._en_tant_que(intrus)
                reponse = self.client.post(f'{V1}/reviews/', {
                    'job_id': self.trajet_b.id, 'rating': 1, 'comment': 'Avis d\'un inconnu',
                }, format='json')
                self.assertEqual(reponse.status_code, 400, reponse.data)

        self.assertEqual(Review.objects.count(), 0)

    # --------------------------------------------------- détail et contrat

    def test_le_detail_de_la_mission_d_autrui_est_refuse(self):
        self._en_tant_que(self.client_a)
        refus_client = self.client.get(f'{V1}/jobs/{self.trajet_b.id}/')
        self._en_tant_que(self.transporteur_a)
        refus_transporteur = self.client.get(f'{V1}/jobs/{self.trajet_b.id}/')

        self.assertEqual(refus_client.status_code, 403)
        self.assertEqual(refus_transporteur.status_code, 404)
        for refus in (refus_client, refus_transporteur):
            self.assertNotIn('Domicile b', str(refus.data))

    def test_le_contrat_d_autrui_et_son_code_de_livraison_sont_refuses(self):
        code = Booking.objects.get(job=self.trajet_b).delivery_pin
        for intrus in (self.client_a, self.transporteur_a):
            for route in ('booking', 'escrow'):
                with self.subTest(intrus=intrus.username, route=route):
                    self._en_tant_que(intrus)
                    reponse = self.client.get(f'{V1}/jobs/{self.trajet_b.id}/{route}/')
                    self.assertEqual(reponse.status_code, 403)
                    self.assertNotIn(code, str(reponse.data))

    def test_les_offres_de_la_mission_d_autrui_sont_refusees(self):
        for intrus in (self.client_a, self.transporteur_a):
            with self.subTest(intrus=intrus.username):
                self._en_tant_que(intrus)
                reponse = self.client.get(f'{V1}/jobs/{self.trajet_b.id}/offers/')
                self.assertEqual(reponse.status_code, 404)

    # DÉFAUT (audit du 25/12/2026, priorité 2) — logistics/views/offers.py,
    # JobOffersView.get_queryset : le commentaire annonce « même réponse que
    # pour un trajet inexistant », mais les deux 404 n'ont pas le même corps
    # (« Not found. » pour la mission d'un autre, « No TransportJob matches the
    # given query. » pour une mission inexistante). Un tiers peut donc savoir
    # quels numéros de mission existent. Retirer @expectedFailure une fois les
    # deux réponses alignées.
    @expectedFailure
    def test_les_offres_d_autrui_repondent_comme_une_mission_inexistante(self):
        self._en_tant_que(self.client_a)
        reponse = self.client.get(f'{V1}/jobs/{self.trajet_b.id}/offers/')
        inexistante = self.client.get(f'{V1}/jobs/{INCONNU}/offers/')
        self.assertEqual(reponse.data, inexistante.data)

    def test_les_demandes_recues_par_un_autre_transporteur_sont_refusees(self):
        self._en_tant_que(self.transporteur_a)
        reponse = self.client.get(f'{V1}/jobs/{self.trajet_b.id}/requests/')
        self.assertEqual(reponse.status_code, 403)

    def test_agir_sur_la_mission_d_autrui_est_refuse_et_ne_change_rien(self):
        code = Booking.objects.get(job=self.trajet_b).delivery_pin
        base = f'{V1}/jobs/{self.trajet_b.id}'
        tentatives = [
            (self.transporteur_a, f'{base}/complete/', {'pin': code}, 403),
            (self.transporteur_a, f'{base}/confirm-start/', {}, 403),
            (self.transporteur_a, f'{base}/transporter-cancel/', {'reason': 'Sabotage'}, 403),
            (self.transporteur_a, f'{base}/events/', {'event': 'LOADED'}, 403),
            (self.client_a, f'{base}/client-cancel/', {'reason': 'Sabotage'}, 403),
            # Le trajet B appartient à son transporteur : pour le client A il
            # n'existe pas (recherche par propriétaire).
            (self.client_a, f'{base}/cancel/', {}, 404),
        ]
        for intrus, url, corps, attendu in tentatives:
            with self.subTest(intrus=intrus.username, url=url):
                self._en_tant_que(intrus)
                reponse = self.client.post(url, corps, format='json')
                self.assertEqual(reponse.status_code, attendu)

        self.trajet_b.refresh_from_db()
        self.assertEqual(self.trajet_b.status, 'IN_PROGRESS')
        self.assertFalse(JobEvent.objects.filter(job=self.trajet_b).exists())
        self.assertTrue(Booking.objects.filter(job=self.trajet_b).exists())

    # ------------------------------------------------------------ messagerie

    def test_la_messagerie_d_autrui_repond_comme_une_mission_inexistante(self):
        # Réponse neutre annoncée par messaging/views.py (JOB_NOT_FOUND).
        for intrus in (self.client_a, self.transporteur_a):
            for route in ('messages', 'conversation'):
                with self.subTest(intrus=intrus.username, route=route):
                    self._en_tant_que(intrus)
                    reponse = self.client.get(f'{V1}/jobs/{self.trajet_b.id}/{route}/')
                    inexistante = self.client.get(f'{V1}/jobs/{INCONNU}/{route}/')
                    self.assertEqual(reponse.status_code, 404)
                    self.assertEqual(reponse.data, inexistante.data)

    def test_ecrire_dans_la_messagerie_d_autrui_est_refuse_et_n_ecrit_rien(self):
        conversation = Conversation.objects.get(job=self.trajet_b)
        messages_avant = Message.objects.filter(conversation=conversation).count()
        self._en_tant_que(self.client_a)

        reponse = self.client.post(
            f'{V1}/jobs/{self.trajet_b.id}/messages/', {'content': 'Coucou'}, format='json',
        )
        inexistante = self.client.post(
            f'{V1}/jobs/{INCONNU}/messages/', {'content': 'Coucou'}, format='json',
        )

        self.assertEqual(reponse.status_code, 404)
        self.assertEqual(reponse.data, inexistante.data)
        self.assertEqual(Message.objects.filter(conversation=conversation).count(), messages_avant)
        # Lire sans y avoir droit ne marque rien comme lu non plus.
        self.assertFalse(conversation.participants.filter(id=self.client_a.id).exists())

    def test_la_conversation_d_autrui_n_est_pas_dans_ma_liste(self):
        conversation_b = Conversation.objects.get(job=self.trajet_b)
        for intrus in (self.client_a, self.transporteur_a):
            with self.subTest(intrus=intrus.username):
                self._en_tant_que(intrus)
                reponse = self.client.get(f'{V1}/conversations/')
                self.assertEqual(reponse.status_code, 200)
                self.assertNotIn(conversation_b.id, [c['id'] for c in reponse.data['results']])
