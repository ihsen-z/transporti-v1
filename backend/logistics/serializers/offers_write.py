"""Dépôt, acceptation et retrait d'une offre."""
import logging
from rest_framework import serializers
from ..models import TransportJob, Offer
from payments.online import (
    PAIEMENT_EN_LIGNE_INDISPONIBLE,
    default_payment_method,
    online_payment_enabled,
)


logger = logging.getLogger('transporti')


class OfferCreateSerializer(serializers.ModelSerializer):
    """
    Serializer for submitting offers.
    Transporter-only. Validates business rules.

    Net-guaranteed model (decision D1): the transporter submits `price_net`
    (what they receive). Commission and client total are computed server-side.
    """
    MAX_PRICE_NET = 100_000

    price_net = serializers.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        model = Offer
        fields = ['job', 'price_net', 'message', 'valid_until']

    def validate_job(self, value):
        # Canal classique fermé : pas de nouvelle offre sur une demande classique.
        if not value.is_return_trip:
            from logistics.classic_channel import ensure_classic_channel_open
            ensure_classic_channel_open()
        if value.status != TransportJob.Status.PUBLISHED:
            raise serializers.ValidationError("Les offres ne sont possibles que sur les missions publiées.")
        return value

    def validate_price_net(self, value):
        if value <= 0:
            raise serializers.ValidationError("Le tarif doit être supérieur à 0.")
        if value > self.MAX_PRICE_NET:
            raise serializers.ValidationError(f"Le tarif ne peut pas dépasser {self.MAX_PRICE_NET} TND.")
        return value

    def to_internal_value(self, data):
        # Legacy contract guard: the pre-D1 client sent `total_price`.
        # Reject it explicitly (before field validation) so a stale bundle
        # gets an honest error instead of a silently reinterpreted amount.
        if 'total_price' in data:
            raise serializers.ValidationError(
                {"total_price": "Champ obsolète. Envoyez `price_net` (le montant que vous recevez)."}
            )
        return super().to_internal_value(data)

    def validate(self, attrs):
        user = self.context['request'].user
        job = attrs['job']

        # KYC obligatoire puis plafond de dette (403, pas une erreur de champ).
        from logistics.kyc import ensure_transporter_verified
        ensure_transporter_verified(user)
        from payments.debt import ensure_transporter_can_engage
        ensure_transporter_can_engage(user)

        # Check existing offer from this transporter
        if Offer.objects.filter(job=job, transporter=user).exists():
            raise serializers.ValidationError({"job": "Vous avez déjà soumis une offre pour cette mission."})

        # Check max active offers (3)
        active_offers = Offer.objects.filter(
            transporter=user,
            status='PENDING'
        ).count()
        if active_offers >= 3:
            raise serializers.ValidationError(
                {"non_field_errors": "Maximum 3 offres en attente. Attendez une réponse ou retirez une offre existante."}
            )

        return attrs

    def create(self, validated_data):
        from payments.services import calculate_from_net

        user = self.context['request'].user
        job = validated_data['job']
        price_net = validated_data['price_net']

        # Net-guaranteed: commission added on top, client pays net + commission
        commission, total_price = calculate_from_net(job.job_type, price_net, job.is_return_trip)

        validated_data['transporter'] = user
        validated_data['status'] = Offer.Status.PENDING
        validated_data['price_net'] = price_net
        validated_data['commission_amount'] = commission
        validated_data['total_price'] = total_price

        offer = super().create(validated_data)

        # Send email notification to job owner
        try:
            from notifications.emails import notify_offer_received
            notify_offer_received(job, offer)
        except Exception as exc:
            # Email failure must never block business logic
            logger.error(
                'OFFER_RECEIVED_EMAIL_FAILED: offer_id=%s error=%s', offer.id, type(exc).__name__,
            )

        # DB notification (P0 Fix)
        try:
            from notifications.services import notify_offer_received as db_notify_offer
            db_notify_offer(job, offer)
        except Exception:
            logger.exception('OFFER_RECEIVED_NOTIFICATION_FAILED: offer_id=%s', offer.id)

        return offer


class OfferAcceptSerializer(serializers.Serializer):
    """
    Serializer to define the contract for accepting an offer.
    payment_method: 'DIGITAL' (escrow) or 'COD' (cash on delivery)
    """
    payment_method = serializers.ChoiceField(
        choices=['DIGITAL', 'COD'],
        # Appelé à chaque requête : COD en mode « espèces seules ».
        default=default_payment_method,
        help_text="DIGITAL = escrow payment, COD = cash on delivery"
    )

    def validate_payment_method(self, value):
        if value == 'DIGITAL' and not online_payment_enabled():
            raise serializers.ValidationError(PAIEMENT_EN_LIGNE_INDISPONIBLE)
        return value


class OfferWithdrawSerializer(serializers.Serializer):
    """
    Serializer for withdrawing an offer.
    """
    reason = serializers.CharField(required=False, allow_blank=True)
