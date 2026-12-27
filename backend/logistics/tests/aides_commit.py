"""
Aide de test partagée : jouer les suites d'après enregistrement.

Les vues d'action envoient leurs messages, e-mails et notifications par
`transaction.on_commit` : ils partent une fois la transaction enregistrée.
Un `TestCase` n'enregistre jamais pour de bon (tout le test est une
transaction annulée à la fin), donc ces suites n'y partent jamais seules.

`ClientQuiEnregistre` rétablit ce qui se passe en production : à la fin de
chaque requête, les suites enregistrées pendant la requête sont jouées. Une
classe de test l'adopte par `client_class = ClientQuiEnregistre`.

Pour vérifier au contraire que rien ne part AVANT l'enregistrement, garder le
client ordinaire et utiliser `self.captureOnCommitCallbacks()` à la main
(voir test_suites_apres_commit.py).
"""
from django.test import TestCase
from rest_framework.test import APIClient


class ClientQuiEnregistre(APIClient):
    """Client d'API qui joue les suites `on_commit` à la fin de chaque requête."""

    def request(self, **kwargs):
        with TestCase.captureOnCommitCallbacks(execute=True):
            return super().request(**kwargs)
