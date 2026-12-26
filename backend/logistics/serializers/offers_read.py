"""Lecture d'une offre, en liste et en détail."""
import logging
from django.core.exceptions import ObjectDoesNotExist
from rest_framework import serializers
from ..models import Offer
from ..noms import nom_abrege
from ..address_privacy import (
    can_see_exact_addresses, public_address, user_from_context, visible_address,
)
from ..requetes_listes import (
    missions_deja_faites_ensemble, missions_du_transporteur, taux_de_reussite,
)

logger = logging.getLogger('transporti')

# « Pas encore calculé » : None ne convient pas, c'est une réponse valable
# (aucun avis) qu'il ne faut pas recalculer.
_ABSENT = object()


class OfferListSerializer(serializers.ModelSerializer):
    """
    Read-only serializer for offer listings.
    Includes transporter trust badge for client-facing visibility,
    and job details for the transporter's "Mes Offres" page.
    """
    transporter_name = serializers.SerializerMethodField()
    transporter_id = serializers.IntegerField(source='transporter.id', read_only=True)
    transporter_rating = serializers.SerializerMethodField()
    transporter_verified = serializers.SerializerMethodField()
    transporter_jobs_count = serializers.SerializerMethodField()
    transporter_completion_rate = serializers.SerializerMethodField()
    transporter_moving_specialist = serializers.SerializerMethodField()
    transporter_avatar = serializers.SerializerMethodField()
    transporter_trust_score = serializers.SerializerMethodField()
    trust_badge = serializers.SerializerMethodField()
    has_worked_together = serializers.SerializerMethodField()
    past_jobs_count = serializers.SerializerMethodField()

    # Job details for transporter's offer tracking view
    # Adresse exacte seulement une fois l'offre acceptée (address_privacy).
    job_pickup = serializers.SerializerMethodField()
    job_dropoff = serializers.SerializerMethodField()
    job_type = serializers.CharField(source='job.job_type', read_only=True)
    job_date = serializers.DateTimeField(source='job.scheduled_time', read_only=True)
    # Nature du job. Le front construit l'URL canonique du job
    # (/demandes/<id> ou /trajets/<id>) depuis cette ligne d'offre, sans
    # avoir a recharger le job pour la connaitre.
    job_is_return_trip = serializers.BooleanField(
        source='job.is_return_trip', read_only=True
    )
    client_name = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = [
            'id', 'job', 'status', 'total_price', 'price_net',
            'commission_amount', 'message',
            'job_pickup', 'job_dropoff', 'job_type', 'job_date',
            'job_is_return_trip',
            'client_name',
            'transporter_id', 'transporter_name', 'transporter_rating',
            'transporter_verified', 'transporter_jobs_count',
            'transporter_completion_rate', 'transporter_moving_specialist',
            'transporter_avatar', 'transporter_trust_score',
            'trust_badge',
            'has_worked_together', 'past_jobs_count',
            'valid_until', 'created_at'
        ]
        read_only_fields = fields

    # Les champs du transporteur lisent les valeurs posées par
    # `requetes_listes.offres_pour_liste` quand la vue est passée par là : une
    # liste ne doit pas payer une requête par ligne. Le calcul direct ne sert
    # qu'à une offre isolée.

    def _adresse(self, obj, side: str) -> str:
        """Même règle que `visible_address`, décidée une fois par offre.

        Savoir si le lecteur est engagé dans la mission peut coûter une
        requête : le départ et l'arrivée partagent la même réponse.
        """
        visible = getattr(obj, '_adresses_exactes', _ABSENT)
        if visible is _ABSENT:
            visible = obj._adresses_exactes = can_see_exact_addresses(
                user_from_context(self.context), obj.job)
        if visible:
            return getattr(obj.job, f'{side}_address')
        return public_address(getattr(obj.job, f'{side}_governorate', ''))

    def get_job_pickup(self, obj) -> str:
        return self._adresse(obj, 'pickup')

    def get_job_dropoff(self, obj) -> str:
        return self._adresse(obj, 'dropoff')

    def get_transporter_name(self, obj) -> str:
        return nom_abrege(obj.transporter)

    def get_transporter_rating(self, obj) -> float:
        avg = getattr(obj, '_transporter_rating', _ABSENT)
        if avg is _ABSENT:
            from reviews.models import Review
            from django.db.models import Avg
            avg = Review.objects.filter(
                target=obj.transporter
            ).aggregate(avg=Avg('rating'))['avg']
        return round(float(avg), 1) if avg else 0.0

    def get_transporter_verified(self, obj) -> bool:
        return getattr(obj.transporter, 'is_verified', False)

    def _missions(self, obj) -> tuple[int, int]:
        """(livrées, annulées par le transporteur), une fois par offre.

        Ces deux nombres étaient lus dans des champs du profil de confiance
        qui n'ont jamais existé (`completed_jobs`, `cancelled_jobs`) :
        l'erreur était avalée et chaque transporteur affichait « 0 mission »
        sans taux de réussite. Ils viennent maintenant des missions réelles.
        """
        if not hasattr(obj, '_transporter_delivered'):
            obj._transporter_delivered, obj._transporter_cancelled = (
                missions_du_transporteur(obj.transporter_id))
        return obj._transporter_delivered, obj._transporter_cancelled

    def get_transporter_jobs_count(self, obj) -> int:
        return self._missions(obj)[0]

    def get_transporter_completion_rate(self, obj) -> int | None:
        return taux_de_reussite(*self._missions(obj))

    def get_transporter_moving_specialist(self, obj) -> bool:
        try:
            specs = obj.transporter.trust_profile.specializations or []
            return 'MOVING' in specs or 'moving' in [s.lower() for s in specs]
        except Exception:
            return False

    def get_transporter_avatar(self, obj):
        # Un transporteur sans profil ou sans photo n'a simplement pas
        # d'avatar ; toute autre erreur (stockage injoignable) est journalisée.
        try:
            profil = obj.transporter.profile
        except ObjectDoesNotExist:
            return None
        try:
            return profil.avatar.url if profil.avatar else None
        except Exception:
            logger.exception('OFFER_AVATAR_URL_FAILED: offer_id=%s', obj.id)
            return None

    def get_transporter_trust_score(self, obj) -> int | None:
        """Dynamic trust score for decision-making (P1-01)."""
        try:
            from trust.transporter_trust import compute_transporter_trust_score
            return compute_transporter_trust_score(obj.transporter)
        except Exception:
            return None

    def get_trust_badge(self, obj) -> dict:
        """Get trust badge for transporter (read-only exposure).

        Même contenu que `logistics.services.get_transporter_trust_badge`,
        mais lu sur le profil déjà chargé avec la liste : le service, lui,
        relit le profil en base à chaque appel.
        """
        try:
            profile = obj.transporter.trust_profile
        except ObjectDoesNotExist:
            return {
                'verification_status': 'NO_PROFILE',
                'trust_score': 0,
                'is_verified': False,
            }
        return {
            'verification_status': profile.verification_status,
            'trust_score': profile.trust_score,
            'is_verified': profile.is_verified,
        }

    def get_client_name(self, obj) -> str:
        """Job owner's name — visible to transporter for accepted offers."""
        owner = obj.job.owner
        name = f"{owner.first_name} {owner.last_name}".strip()
        return name or owner.email.split('@')[0]

    def get_has_worked_together(self, obj) -> bool:
        """P2-07: Check if transporter has completed jobs for this client before."""
        return self.get_past_jobs_count(obj) > 0

    def get_past_jobs_count(self, obj) -> int:
        """P2-07: Number of past completed jobs between this pair."""
        if not hasattr(obj, '_past_jobs_count'):
            obj._past_jobs_count = missions_deja_faites_ensemble(obj)
        return obj._past_jobs_count


class OfferDetailSerializer(serializers.ModelSerializer):
    """
    Detailed offer view with transporter info and trust status.
    """
    transporter = serializers.SerializerMethodField()
    job_summary = serializers.SerializerMethodField()
    trust_badge = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = [
            'id', 'status', 'total_price', 'price_net', 'commission_amount',
            'message', 'valid_until', 'transporter', 'trust_badge',
            'job_summary', 'created_at'
        ]
        read_only_fields = fields

    def get_transporter(self, obj) -> dict:
        return {
            'id': obj.transporter.id,
            'name': f"{obj.transporter.first_name} {obj.transporter.last_name}",
            'phone': obj.transporter.phone if obj.status == 'ACCEPTED' else None
        }
    
    def get_trust_badge(self, obj) -> dict:
        """Get trust badge for transporter (read-only exposure)."""
        from logistics.services import get_transporter_trust_badge
        return get_transporter_trust_badge(obj.transporter)

    def get_job_summary(self, obj) -> dict:
        return {
            'id': obj.job.id,
            'type': obj.job.job_type,
            'pickup': visible_address(user_from_context(self.context), obj.job, 'pickup'),
            'dropoff': visible_address(user_from_context(self.context), obj.job, 'dropoff'),
        }
