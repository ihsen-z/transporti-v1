"""
Retrouve l'adresse réelle du visiteur derrière les proxys de Render.

Le problème : en production une requête traverse Cloudflare puis le réseau
interne de Render. Chacun AJOUTE une adresse à la fin de X-Forwarded-For :

    <ce que le client a écrit>, <visiteur>, <Cloudflare>, <10.x interne Render>

DRF (NUM_PROXIES=1) retenait la dernière, c'est-à-dire une adresse interne
commune à beaucoup de visiteurs : ils partageaient les mêmes plafonds de
requêtes, et le journal d'audit notait « 10.x » pour tout le monde.

La règle : on lit la liste DEPUIS LA DROITE (la gauche est écrite par le
client, donc falsifiable). On saute les adresses internes, puis UNE SEULE
adresse Cloudflare ; la suivante est le visiteur. En sauter plusieurs
laisserait un robot hébergé chez Cloudflare choisir son adresse.

On ne compte pas les proxys : leur nombre dépend de Render et peut changer.
Si la liste Cloudflare ci-dessous vieillit, on retient l'adresse Cloudflare :
moins précis, mais jamais une valeur choisie par le client.
"""
from collections.abc import Callable
from ipaddress import ip_address, ip_network

from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.utils.decorators import sync_and_async_middleware
from asgiref.sync import iscoroutinefunction

# Source : https://www.cloudflare.com/ips-v4 et /ips-v6 (relevé le 23/12/2026).
RESEAUX_CLOUDFLARE = [ip_network(reseau) for reseau in (
    '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22',
    '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20',
    '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13',
    '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
    '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32',
    '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32',
)]

# Réseaux internes. On n'utilise pas `is_private` : il couvre aussi des plages
# de documentation (203.0.113.0/24…), qui ne sont pas des proxys.
RESEAUX_INTERNES = [ip_network(reseau) for reseau in (
    '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '100.64.0.0/10',
    '127.0.0.0/8', '::1/128', 'fc00::/7',
)]


def adresse_visiteur(x_forwarded_for: str) -> str | None:
    """Adresse du visiteur, ou None si l'en-tête ne permet pas de la trouver."""
    cloudflare_saute = False
    derniere_cloudflare: str | None = None

    for morceau in reversed(x_forwarded_for.split(',')):
        try:
            adresse = ip_address(morceau.strip())
        except ValueError:
            break  # illisible : on ne fait pas confiance à ce qui est à gauche

        if any(adresse in reseau for reseau in RESEAUX_INTERNES):
            if cloudflare_saute:
                break  # une adresse interne avant Cloudflare vient du client
            continue
        if not cloudflare_saute and any(adresse in reseau for reseau in RESEAUX_CLOUDFLARE):
            cloudflare_saute = True
            derniere_cloudflare = str(adresse)
            continue
        return str(adresse)

    return derniere_cloudflare


def _normaliser(request: HttpRequest) -> None:
    # NUM_PROXIES=0 signifie « aucun proxy » : l'en-tête vient du client.
    if settings.REST_FRAMEWORK.get('NUM_PROXIES') == 0:
        return
    adresse = adresse_visiteur(request.META.get('HTTP_X_FORWARDED_FOR', ''))
    if adresse:
        request.META['HTTP_X_FORWARDED_FOR'] = adresse


@sync_and_async_middleware
def adresse_visiteur_middleware(get_response: Callable) -> Callable:
    """
    Remplace X-Forwarded-For par la seule adresse du visiteur.

    Fait une fois ici, en premier : plafonds DRF, verrouillage des connexions
    et journal d'audit lisent tous cet en-tête et voient donc la même adresse.
    """
    if iscoroutinefunction(get_response):
        async def middleware(request: HttpRequest) -> HttpResponse:
            _normaliser(request)
            return await get_response(request)
    else:
        def middleware(request: HttpRequest) -> HttpResponse:
            _normaliser(request)
            return get_response(request)
    return middleware
