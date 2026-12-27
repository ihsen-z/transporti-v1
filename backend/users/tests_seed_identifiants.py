"""
Après `seed_test_data`, on peut encore créer des lignes.

Le jeu de données fixe des identifiants à la main (trajets et offres 1 à 9).
Sur PostgreSQL, le compteur d'identifiants ne suit pas : sans remise à niveau,
la première création après le seed reprend l'identifiant 1 et échoue. Les
parcours Playwright l'ont révélé le 26/12/2026 (erreur 500 à la publication
d'un trajet retour). Ce test ne prouve quelque chose que sur PostgreSQL, donc
en intégration continue ; sur SQLite il passe toujours.
"""
from datetime import timedelta
from decimal import Decimal
from io import StringIO

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone

from logistics.models import Offer, TransportJob


class CreerApresLeSeedTests(TestCase):

    def test_un_trajet_et_une_offre_se_creent_apres_le_seed(self):
        call_command('seed_test_data', stdout=StringIO(), stderr=StringIO())
        modele = TransportJob.objects.filter(is_return_trip=True).first()
        self.assertIsNotNone(modele, 'le seed doit créer au moins un trajet retour')

        # Sans identifiant imposé : c'est la base qui choisit le suivant.
        trajet = TransportJob.objects.create(
            owner=modele.owner, status='PUBLISHED', job_type='TRANSPORT',
            is_return_trip=True,
            pickup_address='Sfax', pickup_governorate='Sfax',
            dropoff_address='Tunis', dropoff_governorate='Tunis',
            scheduled_time=timezone.now() + timedelta(days=3),
        )
        offre = Offer.objects.create(
            job=trajet, transporter=modele.owner, status='PENDING',
            total_price=Decimal('112.00'), price_net=Decimal('100.00'),
            commission_amount=Decimal('12.00'),
            valid_until=timezone.now() + timedelta(days=1),
        )
        self.assertGreater(trajet.id, 9)
        self.assertGreater(offre.id, 9)
