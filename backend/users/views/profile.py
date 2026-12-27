"""Profil et préférences de notification."""
from django.core.exceptions import ObjectDoesNotExist
import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from ..serializers import UserProfileSerializer


logger = logging.getLogger('transporti')


class ProfileView(APIView):
    """
    GET /api/auth/profile/ - Returns current user profile.
    PUT /api/auth/profile/ - Updates user profile (partial).
    """
    permission_classes = [IsAuthenticated]
    def get(self, request):
        user_data = UserProfileSerializer(request.user).data
        # Include avatar URL from profile
        avatar_url = None
        try:
            profile = request.user.profile
            if profile.avatar:
                avatar_url = request.build_absolute_uri(profile.avatar.url)
            elif profile.avatar_url:
                avatar_url = profile.avatar_url
        except ObjectDoesNotExist:
            pass  # pas de profil : cas normal, rien à signaler
        except Exception:
            logger.exception('PROFILE_AVATAR_URL_FAILED: user_id=%s', request.user.id)
        user_data['avatar_url'] = avatar_url
        # Include profile fields for frontend settings page
        try:
            prof = request.user.profile
            user_data['address_summary'] = prof.address_summary or ''
            user_data['language_pref'] = prof.language_pref or 'fr'
        except ObjectDoesNotExist:
            user_data['address_summary'] = ''
            user_data['language_pref'] = 'fr'
        return Response({
            'user': user_data
        })

    def put(self, request):
        from ..serializers import UserProfileUpdateSerializer
        
        serializer = UserProfileUpdateSerializer(
            request.user, 
            data=request.data, 
            partial=True
        )
        
        if serializer.is_valid():
            serializer.save()
            
            logger.info(f"USER_PROFILE_UPDATED: user_id={request.user.id}")
            
            return Response({
                'message': 'Profile updated successfully.',
                'user': UserProfileSerializer(request.user).data
            })
            
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class NotificationPreferenceView(APIView):
    """
    GET  /api/auth/notification-preferences/ - Returns current notification preferences.
    PUT  /api/auth/notification-preferences/ - Updates notification preferences (partial).
    """
    def get(self, request):
        from ..models import NotificationPreference
        from ..serializers import NotificationPreferenceSerializer
        prefs, _ = NotificationPreference.objects.get_or_create(user=request.user)
        return Response({
            'data': NotificationPreferenceSerializer(prefs).data
        })

    def put(self, request):
        from ..models import NotificationPreference
        from ..serializers import NotificationPreferenceSerializer
        prefs, _ = NotificationPreference.objects.get_or_create(user=request.user)
        serializer = NotificationPreferenceSerializer(prefs, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            logger.info(f"NOTIFICATION_PREFS_UPDATED: user_id={request.user.id}")
            return Response({
                'message': 'Préférences mises à jour.',
                'data': serializer.data
            })
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
