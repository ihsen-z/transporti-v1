"""
Messaging Serializers - Transporti V1
"""
from rest_framework import serializers
from .models import Conversation, Message


class MessageSerializer(serializers.ModelSerializer):
    """Read-only message serializer."""
    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = [
            'id', 'sender', 'sender_name', 'content',
            'is_system', 'system_code', 'system_params',
            'is_read', 'created_at'
        ]
        read_only_fields = fields

    def get_sender_name(self, obj) -> str:
        if obj.sender:
            # Le nom de famille peut être vide (compte créé sans nom) :
            # l'indexer directement provoquait une erreur 500.
            nom = obj.sender.last_name
            initiale = f" {nom[0]}." if nom else ""
            return f"{obj.sender.first_name}{initiale}".strip() or "Utilisateur"
        return "System"


class MessageCreateSerializer(serializers.Serializer):
    """Create a new message."""
    content = serializers.CharField(min_length=1, max_length=2000, required=True)


class ConversationSerializer(serializers.ModelSerializer):
    """Conversation with latest messages."""
    last_message = MessageSerializer(read_only=True)
    message_count = serializers.IntegerField(read_only=True)
    participant_count = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = [
            'id', 'job', 'is_locked', 'created_at', 'updated_at',
            'last_message', 'message_count', 'participant_count'
        ]
        read_only_fields = fields

    def get_participant_count(self, obj) -> int:
        return obj.participants.count()


class ConversationListSerializer(serializers.ModelSerializer):
    """
    Conversation serializer for the inbox listing.
    Uses annotation-based fields to avoid N+1 queries.
    Requires queryset to be annotated with _last_message_*, _message_count, _unread_count.
    """
    last_message = serializers.SerializerMethodField()
    message_count = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()
    job_title = serializers.SerializerMethodField()
    job_status = serializers.SerializerMethodField()
    other_party_name = serializers.SerializerMethodField()
    # Gouvernorats du trajet : de quoi écrire un titre court et traduisible
    # (« Sfax → Tunis »). `job_title` porte les adresses complètes, que la
    # liste tronquait au point de rendre deux conversations identiques.
    job_pickup_governorate = serializers.CharField(
        source='job.pickup_governorate', read_only=True)
    job_dropoff_governorate = serializers.CharField(
        source='job.dropoff_governorate', read_only=True)

    class Meta:
        model = Conversation
        fields = [
            'id', 'job', 'is_locked', 'created_at', 'updated_at',
            'last_message', 'message_count', 'unread_count',
            'job_title', 'job_status', 'other_party_name',
            'job_pickup_governorate', 'job_dropoff_governorate',
        ]
        read_only_fields = fields

    def get_last_message(self, obj) -> dict | None:
        """Build last_message dict from annotations (no extra query)."""
        msg_id = getattr(obj, '_last_message_id', None)
        if not msg_id:
            return None
        return {
            'id': msg_id,
            'sender': getattr(obj, '_last_message_sender_id', None),
            'sender_name': getattr(obj, '_last_message_sender_name', None) or 'System',
            'content': getattr(obj, '_last_message_content', ''),
            'is_system': getattr(obj, '_last_message_is_system', False),
            'system_code': getattr(obj, '_last_message_system_code', '') or '',
            'system_params': getattr(obj, '_last_message_system_params', None) or {},
            'is_read': getattr(obj, '_last_message_is_read', False),
            'created_at': getattr(obj, '_last_message_created_at', None),
        }

    def get_message_count(self, obj) -> int:
        """Read from annotation (no extra query)."""
        return getattr(obj, '_message_count', 0)

    def get_unread_count(self, obj) -> int:
        """Read from annotation (no extra query)."""
        return getattr(obj, '_unread_count', 0)

    def get_job_title(self, obj) -> str:
        job = obj.job
        return f"{job.pickup_address} → {job.dropoff_address}"

    def get_job_status(self, obj) -> str:
        return obj.job.status

    def get_other_party_name(self, obj) -> str:
        request = self.context.get('request')
        if not request or not request.user:
            return "En attente..."
        for p in obj.participants.all():
            if p.id != request.user.id:
                return f"{p.first_name} {p.last_name[0]}." if p.last_name else p.first_name or p.email
        return "En attente de transporteur"
