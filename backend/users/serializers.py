from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.utils.translation import override

from .langue import LANGUES
from .telephone import valider_telephone

User = get_user_model()


class UserRegistrationSerializer(serializers.ModelSerializer):
    """
    Handles user registration for both CLIENT and TRANSPORTER roles.
    Auto-creates TrustProfile for transporters.
    """
    password = serializers.CharField(
        write_only=True, 
        required=True, 
        style={'input_type': 'password'}
    )
    password_confirm = serializers.CharField(
        write_only=True, 
        required=True, 
        style={'input_type': 'password'}
    )
    role = serializers.ChoiceField(
        choices=[('CLIENT', 'Client'), ('TRANSPORTER', 'Transporter')],
        required=True
    )
    # Langue de l'écran d'inscription : l'e-mail de bienvenue part aussitôt.
    language_pref = serializers.ChoiceField(
        choices=LANGUES, required=False, write_only=True)

    class Meta:
        model = User
        fields = ['email', 'phone', 'password', 'password_confirm', 'role',
                  'first_name', 'last_name', 'language_pref']
        extra_kwargs = {
            'first_name': {'required': True},
            'last_name': {'required': True},
            # Le contrôle d'unicité automatique compare à la casse près et
            # répond en anglais : validate_email et validate_phone le remplacent.
            'email': {'validators': []},
            'phone': {'validators': []},
        }

    def validate_email(self, value):
        # `iexact` : « Leila@… » et « leila@… » sont la même adresse. Comparer
        # avant de passer en minuscules menait à une erreur 500.
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "Cette adresse e-mail est déjà utilisée.", code='email_taken')
        return value.lower()

    def validate_phone(self, value):
        return valider_telephone(value)

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({"password_confirm": "Les mots de passe ne correspondent pas."})
        
        try:
            # Le serveur tourne en anglais ; Django a ces messages en français.
            with override('fr'):
                validate_password(attrs['password'])
        except ValidationError as e:
            raise serializers.ValidationError({"password": list(e.messages)})
        
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        password = validated_data.pop('password')
        langue = validated_data.pop('language_pref', None)

        # I1 (contre-audit L5) — génère un username UNIQUE.
        # `username` hérité d'AbstractUser est unique : deux emails de même
        # partie locale (ahmed@a.tn / ahmed@b.tn) donnaient le même username →
        # IntegrityError = 500 à l'inscription du second. On suffixe si besoin.
        base = validated_data['email'].split('@')[0]
        username = base
        suffix = 1
        while User.objects.filter(username=username).exists():
            suffix += 1
            username = f"{base}{suffix}"
        validated_data['username'] = username

        user = User(**validated_data)
        user.set_password(password)
        user.save()

        if langue:
            from .models import Profile
            Profile.objects.update_or_create(user=user, defaults={'language_pref': langue})

        # Auto-create TrustProfile for transporters
        if validated_data['role'] == 'TRANSPORTER':
            from trust.models import TrustProfile
            TrustProfile.objects.create(user=user)
        
        return user


INVALID_CREDENTIALS_MESSAGE = "Invalid email or password."


class UserLoginSerializer(serializers.Serializer):
    """
    Validates login credentials.
    """
    email = serializers.EmailField(required=True)
    password = serializers.CharField(required=True, write_only=True)

    def validate(self, attrs):
        email = attrs.get('email', '').lower()
        password = attrs.get('password')

        # Même message (et même clé `email`, que lit l'app mobile) pour un
        # e-mail inconnu et un mauvais mot de passe : on ne révèle pas quels
        # e-mails ont un compte.
        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            # Hachage factice : le temps de réponse ne trahit pas non plus
            # l'absence de compte (même technique que ModelBackend de Django).
            User().set_password(password)
            raise serializers.ValidationError({"email": INVALID_CREDENTIALS_MESSAGE})

        if not user.check_password(password):
            raise serializers.ValidationError({"email": INVALID_CREDENTIALS_MESSAGE})

        if not user.is_active:
            raise serializers.ValidationError({"email": "Account is deactivated."})

        attrs['user'] = user
        return attrs


class UserProfileSerializer(serializers.ModelSerializer):
    """
    Read-only user profile for token response.
    """
    verification_status = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'phone', 'role', 'first_name', 'last_name', 
                  'is_phone_verified', 'verification_status']
        read_only_fields = fields

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Ensure superusers or staff are treated as ADMINs in frontend
        if instance.is_superuser or instance.is_staff:
            data['role'] = 'ADMIN'
        return data

    def get_verification_status(self, obj):
        if obj.role == 'TRANSPORTER':
            try:
                return obj.trust_profile.verification_status
            except:
                return 'UNVERIFIED'
        return None


class ProfileSerializer(serializers.ModelSerializer):
    """
    Serializer for the nested Profile model.
    """
    class Meta:
        from .models import Profile
        model = Profile
        fields = ['avatar_url', 'language_pref', 'address_summary', 'bio']


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    """
    Serializer for updating user and nested profile data.
    """
    profile = ProfileSerializer(required=False)
    
    class Meta:
        model = User
        fields = ['first_name', 'last_name', 'phone', 'profile']
        extra_kwargs = {'phone': {'validators': []}}

    def validate_phone(self, value):
        return valider_telephone(value, compte=self.instance)

    def update(self, instance, validated_data):
        profile_data = validated_data.pop('profile', {})
        
        # Update User fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        
        # Update Profile fields
        # Note: Profile is auto-created, but handle case if missing
        try:
            profile = instance.profile
        except User.profile.RelatedObjectDoesNotExist:
            from .models import Profile
            profile = Profile.objects.create(user=instance)
            
        for attr, value in profile_data.items():
            setattr(profile, attr, value)
        profile.save()
        
        return instance


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = None  # Set dynamically to avoid circular imports
        fields = [
            'email_enabled', 'push_enabled', 'sms_enabled',
            'notify_new_offer', 'notify_offer_accepted',
            'notify_job_completed', 'notify_new_message', 'notify_dispute',
        ]

    def __init__(self, *args, **kwargs):
        from .models import NotificationPreference
        self.Meta.model = NotificationPreference
        super().__init__(*args, **kwargs)
