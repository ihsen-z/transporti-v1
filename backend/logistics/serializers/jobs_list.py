"""Demande de transport telle qu'elle apparaît dans une liste."""
from decimal import Decimal
from rest_framework import serializers
from ..models import TransportJob
from ..noms import nom_abrege
from ..address_privacy import ExactAddressesAfterAgreementMixin


class TransportJobListSerializer(ExactAddressesAfterAgreementMixin,
                                serializers.ModelSerializer):
    """
    Read-only serializer for job listings.
    """
    owner_name = serializers.SerializerMethodField()
    offer_count = serializers.SerializerMethodField()
    # Trust signals of the person behind the trip. Without them a client had to
    # decide from a first name alone, which contradicts the "vérifié" promise —
    # and had no id to open the public profile with.
    owner_rating = serializers.SerializerMethodField()
    owner_review_count = serializers.SerializerMethodField()
    owner_verification_status = serializers.SerializerMethodField()
    # C1.2 (lot 3) — l'economie estimee, calculee SERVEUR.
    #
    # Cote client, elle exigerait un appel a estimate-price par trajet affiche.
    # Surtout, la decision 6 impose un chiffre identique sur les deux
    # plateformes : deux implementations produiraient deux montants pour le
    # meme trajet.
    estimated_savings = serializers.SerializerMethodField()
    savings_basis = serializers.SerializerMethodField()

    class Meta:
        model = TransportJob
        fields = [
            'id', 'job_type', 'status', 'pickup_address', 'dropoff_address',
            'pickup_governorate', 'dropoff_governorate',
            'scheduled_time', 'specifications', 'owner_name', 'offer_count',
            'owner_id', 'owner_rating', 'owner_review_count',
            'owner_verification_status',
            'price_tnd_min', 'price_tnd_max',
            'is_return_trip', 'available_capacity', 'instant_booking',
            'available_capacity_kg', 'available_capacity_m3',
            'estimated_savings', 'savings_basis',
            'distance_km', 'route_polyline',
            'created_at'
        ]
        read_only_fields = fields

    def get_owner_name(self, obj) -> str:
        return nom_abrege(obj.owner)

    def get_offer_count(self, obj) -> int:
        return obj.offers.filter(status='PENDING').count()

    def get_owner_rating(self, obj) -> float | None:
        """Average rating received by the trip owner, None if never rated.

        Reads the `_owner_rating` annotation when the view provided one
        (return-trip matching does), and only falls back to a per-row query
        otherwise — a list endpoint must not pay an aggregate per item.
        """
        value = getattr(obj, '_owner_rating', None)
        if value is None:
            from django.db.models import Avg
            value = obj.owner.reviews_received.aggregate(v=Avg('rating'))['v']
        return round(float(value), 2) if value is not None else None

    def get_owner_review_count(self, obj) -> int:
        value = getattr(obj, '_owner_review_count', None)
        if value is None:
            value = obj.owner.reviews_received.count()
        return int(value)

    def get_owner_verification_status(self, obj) -> str | None:
        profile = getattr(obj.owner, 'trust_profile', None)
        return profile.verification_status if profile is not None else None

    def _prix_trajet_dedie(self, obj):
        """
        Prix de reference d'un transport dedie sur ce corridor.

        Reference = `base_calculated` de la grille tarifaire, c'est-a-dire le
        prix TYPIQUE d'un trajet dedie — ni le plancher, ni le plafond.
        Prendre le plancher sous-estimerait l'economie.

        Les trajets retour n'ont PAS de coordonnees : ils sont saisis par
        corridor, gouvernorat a gouvernorat. On resout donc les centroides
        avant d'appeler `estimate_price`, qui n'accepte que des coordonnees.
        Sans cette resolution, l'economie serait toujours absente sur
        exactement les trajets qu'elle doit valoriser.
        """
        from ..pricing import estimate_price, GOVERNORATE_CENTROIDS

        depart = (obj.pickup_lat, obj.pickup_lng)
        arrivee = (obj.dropoff_lat, obj.dropoff_lng)
        if depart[0] is None or arrivee[0] is None:
            depart = GOVERNORATE_CENTROIDS.get(
                (obj.pickup_governorate or '').strip().lower())
            arrivee = GOVERNORATE_CENTROIDS.get(
                (obj.dropoff_governorate or '').strip().lower())
            if not depart or not arrivee:
                return None

        resultat = estimate_price(
            pickup_lat=depart[0], pickup_lng=depart[1],
            dropoff_lat=arrivee[0], dropoff_lng=arrivee[1],
            job_type=obj.job_type,
        )
        # `estimate_price` signale ses echecs par un `grid_source` d'erreur
        # plutot que par une exception : on ne masque donc rien avec un
        # `except` large, qui avalerait aussi les erreurs de programmation.
        if not resultat or resultat.get('grid_source') == 'error':
            return None
        base = resultat.get('base_calculated')
        return Decimal(str(base)) if base else None

    def get_estimated_savings(self, obj):
        """
        Ce que le client economise par rapport a un transport dedie.

        `None` — et non zero — quand le calcul n'est pas possible : trajet non
        retour, prix non annonce, ou grille indisponible. Un zero se lirait
        comme « aucune economie », ce qui est un message different de
        « economie inconnue ».

        Le calcul part du HAUT de la fourchette annoncee : c'est l'economie
        que le client garde meme au prix le plus eleve. Partir du bas faisait
        ecrire « Vous economisez 16 TND » sur un trajet a 320-420 TND, face a
        un dedie a 336 TND.

        Une economie negative n'est jamais affichee : si le retour coute plus
        cher qu'un dedie, il n'y a rien a vanter.
        """
        if not obj.is_return_trip or obj.price_tnd_min is None:
            return None
        dedie = self._prix_trajet_dedie(obj)
        if dedie is None:
            return None
        prix_haut = max(obj.price_tnd_min, obj.price_tnd_max or obj.price_tnd_min)
        economie = dedie - prix_haut
        return float(round(economie, 2)) if economie > 0 else None

    def get_savings_basis(self, obj):
        """
        La base de comparaison, affichee A COTE du montant.

        Decision du 26/08 : jamais un montant nu. Une economie sans reference
        n'est pas verifiable par le client, donc pas credible.
        """
        if self.get_estimated_savings(obj) is None:
            return None
        dedie = self._prix_trajet_dedie(obj)
        return float(round(dedie, 2)) if dedie is not None else None
