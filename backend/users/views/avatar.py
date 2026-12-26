"""Envoi de la photo de profil."""
import logging
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser


logger = logging.getLogger('transporti')


# Côté le plus long d'un avatar après ré-encodage (pixels)
AVATAR_MAX_DIMENSION = 512


class AvatarUploadView(APIView):
    """
    POST /api/auth/avatar/
    Upload or replace the user's profile avatar.
    Accepts multipart/form-data with an 'avatar' file field.
    """
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        avatar_file = request.FILES.get('avatar')

        if not avatar_file:
            return Response(
                {'error': 'Aucun fichier fourni. Envoyez un champ "avatar".'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validate file type
        allowed_types = ['image/jpeg', 'image/png', 'image/webp']
        if avatar_file.content_type not in allowed_types:
            return Response(
                {'error': 'Format non supporté. Utilisez JPG, PNG ou WebP.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validate file size (2 MB max)
        max_size = 2 * 1024 * 1024
        if avatar_file.size > max_size:
            return Response(
                {'error': 'Le fichier est trop volumineux. Maximum 2 Mo.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Le type déclaré ne prouve rien : on relit l'image avec Pillow et on
        # stocke un JPEG neuf, sous un nom aléatoire (transporti_core/images.py).
        from transporti_core.images import InvalidImage, reencode_as_jpeg
        try:
            clean_avatar = reencode_as_jpeg(avatar_file, max_dimension=AVATAR_MAX_DIMENSION)
        except InvalidImage:
            logger.warning(f"AVATAR_REJECTED: user_id={request.user.id}, not a valid image")
            return Response(
                {'error': 'Le fichier n\'est pas une image valide.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Get or create profile
        from ..models import Profile
        profile, created = Profile.objects.get_or_create(user=request.user)

        # Delete old avatar file if it exists
        if profile.avatar:
            try:
                profile.avatar.delete(save=False)
            except Exception:
                logger.exception('AVATAR_OLD_FILE_DELETE_FAILED: user_id=%s', request.user.id)

        # Save new avatar
        profile.avatar = clean_avatar
        profile.save()

        # Build the full URL
        avatar_url = request.build_absolute_uri(profile.avatar.url)

        logger.info(f"AVATAR_UPLOADED: user_id={request.user.id}, size={avatar_file.size}")

        return Response({
            'avatar_url': avatar_url,
            'message': 'Photo de profil mise à jour avec succès.',
        })

    def delete(self, request):
        """DELETE /api/auth/avatar/ — Remove avatar."""
        from ..models import Profile
        try:
            profile = request.user.profile
            if profile.avatar:
                profile.avatar.delete(save=False)
                profile.avatar = None
                profile.save()
            return Response({'message': 'Photo supprimée.'})
        except Profile.DoesNotExist:
            return Response({'error': 'Profil introuvable.'}, status=status.HTTP_404_NOT_FOUND)
