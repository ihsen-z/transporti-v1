"""Petits outils partagés par les tests d'analytics."""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone

from analytics.models import UserSession

User = get_user_model()


def creer_utilisateur(nom: str, role: str = 'CLIENT') -> User:
    """Crée un compte minimal ; l'adresse sert aussi d'identifiant."""
    email = f'{nom}@test.tn'
    return User.objects.create_user(
        username=email, email=email, password='SecurePass123!', role=role,
    )


def creer_session(user: User, jours: int = 0, duree: int | None = None) -> UserSession:
    """
    Crée une session commencée il y a `jours` jours.

    `started_at` est en auto_now_add : on le réécrit par update() après coup,
    seule façon de fabriquer une session dans le passé.
    """
    session = UserSession.objects.create(user=user)
    debut = timezone.now() - timedelta(days=jours)
    champs = {'started_at': debut, 'last_activity_at': debut}
    if duree is not None:
        champs['duration_seconds'] = duree
        champs['ended_at'] = debut + timedelta(seconds=duree)
    UserSession.objects.filter(pk=session.pk).update(**champs)
    session.refresh_from_db()
    return session
