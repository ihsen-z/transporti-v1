"""Changement de mot de passe et suppression du compte."""
import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from ..services_account_closure import ClotureImpossible, cloturer_compte
from ..tokens import issue_user_tokens
from ..services_sessions import revoke_all_refresh_tokens


logger = logging.getLogger('transporti')


class ChangePasswordView(APIView):
    """
    POST /api/auth/change-password/
    Allows authenticated users to change their password.
    """
    def post(self, request):
        current_password = request.data.get('current_password', '')
        new_password = request.data.get('new_password', '')

        if not current_password or not new_password:
            return Response(
                {'error': 'Les champs mot de passe actuel et nouveau sont requis.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not request.user.check_password(current_password):
            return Response(
                {'current_password': 'Le mot de passe actuel est incorrect.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(new_password, request.user)
        except ValidationError as e:
            return Response(
                {'new_password': list(e.messages)},
                status=status.HTTP_400_BAD_REQUEST
            )

        request.user.set_password(new_password)
        request.user.save()
        # Toutes les sessions ouvertes (autres appareils compris) tombent...
        revoke_all_refresh_tokens(request.user, reason='password_change')
        # ... sauf celle qui fait la demande : une NOUVELLE paire, émise après
        # la révocation, remplace la sienne (même forme que la connexion).
        tokens = issue_user_tokens(request.user)

        logger.info(f"PASSWORD_CHANGED: user_id={request.user.id}")

        return Response({
            'message': 'Mot de passe modifié avec succès.',
            'tokens': tokens,
        })


class DeleteAccountView(APIView):
    """
    DELETE /api/auth/account/ — l'utilisateur clôture son propre compte.

    Exigence de recevabilité des stores (Google Play, App Store) : toute
    application permettant de créer un compte doit permettre de le supprimer
    depuis l'application. La logique vit dans `services_account_closure` : le
    compte est anonymisé, pas détruit, pour que les missions et les écritures
    comptables survivent.

    Le mot de passe est redemandé : c'est une action irréversible, et une
    session volée ne doit pas pouvoir l'exécuter.
    """

    def delete(self, request):
        password = request.data.get('password', '')
        if not password:
            return Response(
                {'password': 'Confirmez votre mot de passe pour supprimer le compte.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if not request.user.check_password(password):
            return Response(
                {'password': 'Mot de passe incorrect.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            cloturer_compte(request.user)
        except ClotureImpossible as exc:
            # Le message porte la cause ET ce qu'il faut faire pour débloquer.
            return Response(
                {'error': exc.message, 'code': exc.code, 'valeur': exc.valeur},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({'message': 'Votre compte a été supprimé.'})
