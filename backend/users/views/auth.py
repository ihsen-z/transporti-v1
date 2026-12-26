"""Inscription et connexion."""
import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from ..serializers import (
    UserRegistrationSerializer,
    UserLoginSerializer,
    UserProfileSerializer,
)
from .. import login_lockout
from ..tokens import issue_user_tokens
from transporti_core.client_ip import get_client_ip
from transporti_core.throttling import AuthRateThrottle


logger = logging.getLogger('transporti')


ACCOUNT_LOCKED_MESSAGE = (
    'Too many failed login attempts. Please try again in 30 minutes '
    'or reset your password.'
)


class RegisterView(APIView):
    """
    POST /api/auth/register/
    Handles user registration for CLIENT and TRANSPORTER roles.
    Returns JWT tokens on success (auto-login).
    """
    permission_classes = [AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        
        if serializer.is_valid():
            user = serializer.save()
            
            logger.info(f"USER_REGISTERED: user_id={user.id}, email={user.email}, role={user.role}")
            
            # Send welcome email (async-safe: never blocks registration)
            try:
                from notifications.emails import notify_welcome
                notify_welcome(user)
            except Exception as exc:
                logger.error(
                    'WELCOME_EMAIL_FAILED: user_id=%s error=%s', user.id, type(exc).__name__,
                )
            
            # Generate JWT tokens (auto-login)
            refresh = RefreshToken.for_user(user)
            
            # Add custom claims to token
            refresh['role'] = user.role
            refresh['is_verified'] = user.is_phone_verified
            
            return Response({
                'message': 'Registration successful.',
                'user': UserProfileSerializer(user).data,
                'tokens': {
                    'refresh': str(refresh),
                    'access': str(refresh.access_token),
                }
            }, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    """
    POST /api/auth/login/
    Validates credentials and returns JWT tokens.
    """
    permission_classes = [AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        # Verrouillage : 5 échecs → 30 min, par e-mail saisi (qu'il existe ou
        # non : la réponse ne trahit rien) ET adresse du client, distinct de
        # celui du back-office (users/login_lockout.py). Un tiers anonyme ne
        # peut plus bloquer le compte d'un autre depuis sa propre adresse.
        email_key = str(request.data.get('email', '')).strip().lower()
        client_ip = get_client_ip(request)
        scope = login_lockout.USER_SCOPE
        if email_key and login_lockout.is_locked(scope, email_key, client_ip):
            logger.warning("USER_LOGIN_LOCKED: too many failed attempts")
            return Response(
                {'error': ACCOUNT_LOCKED_MESSAGE, 'code': 'account_locked'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        serializer = UserLoginSerializer(data=request.data)

        if serializer.is_valid():
            user = serializer.validated_data['user']
            login_lockout.clear(scope, email_key, client_ip)

            logger.info(f"USER_LOGIN: user_id={user.id}, email={user.email}")
            
            # Jetons : même contenu partout (users/tokens.py).
            tokens = issue_user_tokens(user)

            return Response({
                'message': 'Login successful.',
                'user': UserProfileSerializer(user).data,
                'tokens': tokens,
            }, status=status.HTTP_200_OK)

        if email_key:
            login_lockout.record_failure(scope, email_key, client_ip)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
