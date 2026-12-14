"""Mot de passe oublié : demande et confirmation."""
import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from django.conf import settings as django_settings
from .. import login_lockout
from ..services_sessions import revoke_all_refresh_tokens
from transporti_core.throttling import AuthRateThrottle


logger = logging.getLogger('transporti')


class PasswordResetRequestView(APIView):
    """
    POST /api/auth/password-reset/
    Accepts { email } and generates a password reset token, then sends it by
    e-mail. Whether the message actually leaves the server depends on
    EMAIL_BACKEND: console in development, SMTP once configured.

    Until now this view only wrote the link to the log, so the "forgot my
    password" flow was a dead end — the user was told an e-mail had been sent
    and none ever was.
    """
    permission_classes = [AllowAny]
    # Même plafond que la connexion : évite d'inonder une boîte de liens.
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        from django.contrib.auth import get_user_model
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.http import urlsafe_base64_encode
        from django.utils.encoding import force_bytes

        User = get_user_model()
        email = request.data.get('email', '').strip().lower()

        if not email:
            return Response(
                {'error': 'Email requis.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Always return 200 to prevent email enumeration
        try:
            user = User.objects.get(email=email)
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            # Use configurable FRONTEND_URL (defaults to localhost:3000 in dev)
            frontend_url = getattr(django_settings, 'FRONTEND_URL', 'http://localhost:3000')
            reset_link = f"{frontend_url}/reset-password?uid={uid}&token={token}"
            
            # Deep Link Support for Mobile
            mobile_enabled = getattr(django_settings, 'MOBILE_DEEP_LINK_ENABLED', False)
            mobile_link = ''
            if mobile_enabled:
                mobile_scheme = getattr(django_settings, 'MOBILE_APP_SCHEME', 'transporti')
                mobile_link = f"{mobile_scheme}://reset-password?uid={uid}&token={token}"

            # Jamais le lien dans les journaux : il contient le jeton, donc
            # quiconque lit les logs pourrait prendre le compte.
            logger.info(f"PASSWORD_RESET_REQUESTED: user_id={user.id}")

            # Actually send the message. Failure is logged inside the service and
            # must not change the response — leaking "this address is unknown"
            # or "sending failed" would enable account enumeration.
            try:
                from notifications.emails import send_transactional_email
                send_transactional_email(
                    'password_reset',
                    recipient_email=user.email,
                    recipient_name=user.first_name,
                    context={
                        'reset_link': reset_link,
                        'mobile_link': mobile_link,
                        'platform_url': reset_link,
                    },
                )
            except Exception as exc:
                logger.error(f"PASSWORD_RESET_EMAIL_FAILED: user_id={user.id}, error={exc.__class__.__name__}")
        except User.DoesNotExist:
            # Silent — no information leak
            logger.info("PASSWORD_RESET_REQUESTED: unknown email")

        return Response({
            'message': 'Si un compte existe avec cette adresse, un lien de réinitialisation a été envoyé.'
        })


class PasswordResetConfirmView(APIView):
    """
    POST /api/auth/password-reset/confirm/
    Accepts { uid, token, new_password } and resets the password.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        from django.contrib.auth import get_user_model
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.http import urlsafe_base64_decode
        from django.utils.encoding import force_str

        User = get_user_model()
        uid = request.data.get('uid', '')
        token = request.data.get('token', '')
        new_password = request.data.get('new_password', '')

        if not uid or not token or not new_password:
            return Response(
                {'error': 'Tous les champs sont requis.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=user_id)
        except (User.DoesNotExist, ValueError, TypeError):
            return Response(
                {'error': 'Lien invalide ou expiré.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not default_token_generator.check_token(user, token):
            return Response(
                {'error': 'Lien expiré. Veuillez refaire la demande.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Mêmes règles que l'inscription et le changement de mot de passe
        # (AUTH_PASSWORD_VALIDATORS). Le message `error` garde le mot
        # « caractères » : c'est ce que l'app mobile lit pour afficher
        # « mot de passe trop faible » plutôt que « lien invalide ».
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(new_password, user)
        except ValidationError as e:
            messages = list(e.messages)
            return Response(
                {
                    'error': (
                        'Mot de passe trop faible (au moins 8 caractères, '
                        'ni trop courant ni uniquement des chiffres). '
                        + ' '.join(messages)
                    ),
                    'new_password': messages,
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        user.set_password(new_password)
        user.save()
        # Lien utilisé : on ferme les sessions ouvertes et on lève le
        # verrouillage de connexion éventuel.
        revoke_all_refresh_tokens(user, reason='password_reset')
        login_lockout.clear_all_for_email(user.email)
        logger.info(f"PASSWORD_RESET_CONFIRMED: user_id={user.id}")

        return Response({
            'message': 'Mot de passe réinitialisé avec succès. Vous pouvez maintenant vous connecter.'
        })
