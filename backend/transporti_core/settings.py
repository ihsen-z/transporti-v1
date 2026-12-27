"""
Django settings for transporti_core project.
Production-hardened configuration with environment variable support.
"""
import os
import sys
from decimal import Decimal
from pathlib import Path
from datetime import timedelta

# True while running the test suite. Le routage sort sur le reseau : le laisser
# actif rendrait les tests lents et dependants d'un service tiers.
TESTING = 'test' in sys.argv

# Routage des trajets (logistics/routing.py). Desactive -> repli haversine.
ROUTING_ENABLED = (
    os.environ.get('ROUTING_ENABLED', '1').strip().lower() not in ('0', 'false', 'no')
    and not TESTING
)

# Load environment from .env file if present
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass  # python-dotenv not installed, use system env vars

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent


# =============================================================================
# SECURITY SETTINGS
# =============================================================================

# SECURITY: Environment detection (must be FIRST for production guards)
# Render pose RENDER=true dans tous ses conteneurs : sans ENV, le service se
# croyait en développement (admin Django, documentation publique, clé de
# développement acceptée, gardes sautées). RENDER suffit donc à passer en
# production. La CI (ENV=test), les tests et le poste local ne posent pas RENDER.
_ON_RENDER = os.environ.get('RENDER', '').strip().lower() in ('true', '1', 'yes')
_ENV_RAW = os.environ.get('ENV', os.environ.get('DJANGO_ENV', ''))
ENV = (_ENV_RAW or ('production' if _ON_RENDER else 'development')).lower()
IS_PRODUCTION = ENV in ('production', 'prod', 'live') or _ON_RENDER

# SECURITY: Debug mode - defaults to False for production safety
DEBUG = os.environ.get('DEBUG', 'False').lower() in ('true', '1', 'yes')

# SECURITY: Seed endpoint (/api/auth/seed/) — double verrou : requiert DEBUG
# ET l'opt-in explicite ENABLE_SEED_ENDPOINT. Jamais actif en production.
ENABLE_SEED_ENDPOINT = DEBUG and os.environ.get(
    'ENABLE_SEED_ENDPOINT', 'False'
).lower() in ('true', '1', 'yes')

# SECURITY: Load from environment variable, fail if not set in production
_default_key = 'django-insecure-dev-only-replace-in-production'
SECRET_KEY = os.environ.get('SECRET_KEY', _default_key)

# SECURITY: BLOCK startup if using default key in production
if IS_PRODUCTION and SECRET_KEY == _default_key:
    raise RuntimeError(
        "CRITICAL: SECRET_KEY is using the default insecure value. "
        "Set a strong SECRET_KEY in your environment variables before deploying."
    )

# SECURITY: Separate JWT signing key — also crash if default in production
JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY', SECRET_KEY)
if IS_PRODUCTION and JWT_SECRET_KEY == _default_key:
    raise RuntimeError(
        "CRITICAL: JWT_SECRET_KEY is using the default insecure value. "
        "Set a strong JWT_SECRET_KEY in your environment variables before deploying."
    )

# SECURITY: Allowed hosts from environment
ALLOWED_HOSTS = [
    h.strip() for h in 
    os.environ.get('ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',')
    if h.strip()
]
ALLOWED_HOSTS.extend(['.onrender.com', 'transporti-v1.onrender.com'])


# =============================================================================
# PRODUCTION SECURITY FLAGS
# =============================================================================

if IS_PRODUCTION:
    # Force HTTPS in production
    SECURE_SSL_REDIRECT = True
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    # Le contrôle de santé de Render appelle /ping/ en HTTP interne : sans
    # exemption, il recevrait une redirection 301 au lieu de la vraie réponse.
    SECURE_REDIRECT_EXEMPT = [r'^ping/$']
    
    # Secure cookies
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    
    # HSTS (1 year)
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    
    # Content security
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'DENY'
else:
    # Development defaults
    SECURE_SSL_REDIRECT = False
    SESSION_COOKIE_SECURE = False
    CSRF_COOKIE_SECURE = False
    SECURE_HSTS_SECONDS = 0


# =============================================================================
# APPLICATION DEFINITION
# =============================================================================

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third Party
    'rest_framework',
    'corsheaders',
    'drf_spectacular',
    # Liste noire des refresh tokens : requise par BLACKLIST_AFTER_ROTATION et
    # par la déconnexion (POST auth/logout/). Migrations fournies par simplejwt.
    'rest_framework_simplejwt.token_blacklist',

    # Transporti V1 Modules
    'users',
    'trust',
    'logistics',
    'payments',
    'reviews',
    'support',
    'notifications',
    'messaging',
    'analytics',
    'admin_audit',
]

MIDDLEWARE = [
    # En premier : tout ce qui suit doit voir la vraie adresse du visiteur.
    'transporti_core.adresse_visiteur.adresse_visiteur_middleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'analytics.middleware.PresenceMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'transporti_core.urls'

# =============================================================================
# CORS CONFIGURATION
# =============================================================================

# Espaces et « / » final retirés de chaque origine : une faute de saisie
# (« https://site.netlify.app/ ») faisait échouer migrate (corsheaders.E014).
from transporti_core.production_guards import normalize_origins as _normalize_origins
CORS_ALLOWED_ORIGINS = _normalize_origins(
    os.environ.get('CORS_ALLOWED_ORIGINS', 'http://localhost:3000,http://localhost:3001,http://localhost:5173,http://localhost:8081,http://localhost:8082,https://transporti-frontend.onrender.com')
)

CORS_ALLOW_CREDENTIALS = True

CORS_EXPOSE_HEADERS = [
    'Content-Disposition',
]

from corsheaders.defaults import default_headers
CORS_ALLOW_HEADERS = list(default_headers) + [
    'x-platform',
]

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'transporti_core.wsgi.application'


# =============================================================================
# DATABASE
# =============================================================================

# Database: PostgreSQL via DATABASE_URL (Docker/Render) or SQLite fallback for dev.
# dj-database-url gère les schémas postgres:// et postgresql://, les ports
# implicites et les query params (?sslmode=require, posé par Neon et Render).
_db_url = os.environ.get('DB_URL_OVERRIDE') or os.environ.get('DATABASE_URL', '')
if _db_url:
    import dj_database_url
    DATABASES = {
        'default': dj_database_url.parse(
            _db_url,
            # Base de production : Neon gratuit (décision du 26/10/2026). Neon
            # met la base en pause après 5 min sans requête et coupe alors les
            # connexions. Une connexion gardée plus longtemps (600 s avant)
            # donnait « SSL SYSCALL error: EOF detected » au réveil. On la garde
            # 60 s au plus, et Django vérifie qu'elle vit avant de la réutiliser.
            conn_max_age=60,
            conn_health_checks=True,
            # L'adresse « -pooler » de Neon passe par PgBouncer en mode
            # transaction, qui ne supporte pas les curseurs côté serveur.
            disable_server_side_cursors='-pooler' in _db_url,
        )
    }
    # Le réveil d'une base Neon en pause prend quelques secondes.
    DATABASES['default'].setdefault('OPTIONS', {})['connect_timeout'] = 10
else:
    # SQLite fallback for local dev without Docker
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }


# =============================================================================
# PASSWORD VALIDATION
# =============================================================================

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]


# =============================================================================
# INTERNATIONALIZATION
# =============================================================================

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Africa/Tunis'
USE_I18N = True
USE_TZ = True


# =============================================================================
# STATIC FILES
# =============================================================================

STATIC_URL = 'static/'


# =============================================================================
# MEDIA FILES (User uploads: photos, documents)
# =============================================================================

MEDIA_ROOT = BASE_DIR / 'media'
MEDIA_URL = '/media/'

# Max upload size: 10 MB (allows 5 MB images with overhead)
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024


# =============================================================================
# DEFAULT PRIMARY KEY
# =============================================================================

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'


# =============================================================================
# AUTH
# =============================================================================

AUTH_USER_MODEL = 'users.User'


# =============================================================================
# REST FRAMEWORK
# =============================================================================

REST_FRAMEWORK = {
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    # Pagination: prevent unbounded responses
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    # API Throttling for rate limiting
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '100/hour',
        'user': '1000/hour',
        'auth': '10/minute',        # Login/register rate limit
        'admin_auth': '5/10m',      # Admin login - strict rate limit (5 per 10 min)
        'admin_action': '30/minute', # Admin sensitive actions (suspend/activate/warn/reset)
        'booking': '20/minute',     # Offer/job creation rate limit
        'payment': '10/minute',     # Payment actions rate limit
        'messaging': '60/minute',   # Messaging endpoints (polling support)
    },
    # Nombre de proxys de confiance devant Django (variable NUM_PROXIES).
    # Sans cette valeur, DRF prend le X-Forwarded-For tel que le client l'envoie :
    # en changeant cet en-tête à chaque requête, on échappait à tous les plafonds
    # anonymes. Avec N, DRF ne retient que l'adresse ajoutée par le N-ième proxy.
    # Laisser 1 sur Render : adresse_visiteur_middleware a déjà réduit l'en-tête
    # à la seule adresse du visiteur. 0 = pas de proxy (REMOTE_ADDR seul).
    'NUM_PROXIES': int(os.environ.get('NUM_PROXIES', '1')),
}

# Interrupteur de limitation de debit, pour les suites de bout en bout UNIQUEMENT.
#
# La suite Playwright rejoue les trois parcours plusieurs fois par heure, et
# chaque parcours enchaine des dizaines d'appels. Le plafond `user: 1000/hour`
# — dimensionne contre l'abus en production — finit par se declencher, et les
# tests echouent alors sur des 429 qui ressemblent a des defauts fonctionnels.
#
# Le remede n'est PAS de relever le plafond de production : ce serait affaiblir
# une protection reelle pour la commodite d'un test. C'est un interrupteur
# explicite, ferme par defaut, que seule la machine de test ouvre :
#
#     THROTTLING_DISABLED=1 python manage.py runserver
#
# A NE JAMAIS POSITIONNER EN PRODUCTION. Le journal l'annonce au demarrage pour
# qu'un environnement mal configure se voie.
if os.getenv('THROTTLING_DISABLED') == '1':
    REST_FRAMEWORK['DEFAULT_THROTTLE_CLASSES'] = []
    # Les PORTEES restent declarees, avec un taux `None`, qui vaut « aucune
    # limite » pour DRF. Les supprimer ferait lever `ImproperlyConfigured: No
    # default throttle rate set for 'auth' scope` a la premiere connexion : les
    # vues qui posent `throttle_classes = [AuthRateThrottle]` cherchent leur
    # portee par son nom, quelles que soient les classes par defaut.
    REST_FRAMEWORK['DEFAULT_THROTTLE_RATES'] = {
        portee: None for portee in REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']
    }
    import warnings
    warnings.warn(
        "THROTTLING_DISABLED=1 : la limitation de debit est DESACTIVEE. "
        "Acceptable pour une suite de tests, jamais en production.",
        RuntimeWarning,
    )

SPECTACULAR_SETTINGS = {
    'TITLE': 'Transporti V1 API',
    'DESCRIPTION': 'Modular Monolith API for Transporti Tunisia',
    'VERSION': '1.0.0',
    'COMPONENT_SPLIT_REQUEST': True,
    'SERVE_INCLUDE_SCHEMA': False,
    'ENUM_NAME_OVERRIDES': {},
    # Gracefully handle serializer introspection issues
    'POSTPROCESSING_HOOKS': [
        'drf_spectacular.hooks.postprocess_schema_enums',
    ],
}

# Outils exposés (lus par transporti_core/urls_outils.py).
# Le back-office réel est le site Next.js : l'admin Django n'est qu'un outil de
# secours, et la documentation d'API décrit toutes les routes.
#   DJANGO_ADMIN_ENABLED : monte /admin/. Défaut : faux en production, vrai ailleurs.
#   API_DOCS_PUBLIC      : /api/docs/ et /api/schema/ ouverts à tous. Défaut :
#                          faux en production (réservés aux ADMIN), vrai ailleurs.
def _drapeau(nom: str, defaut: bool) -> bool:
    valeur = os.environ.get(nom)
    if valeur is None or valeur.strip() == '':
        return defaut
    return valeur.strip().lower() in ('true', '1', 'yes')


DJANGO_ADMIN_ENABLED = _drapeau('DJANGO_ADMIN_ENABLED', not IS_PRODUCTION)
API_DOCS_PUBLIC = _drapeau('API_DOCS_PUBLIC', not IS_PRODUCTION)

# Canal « classique » (le client publie un besoin, les transporteurs font des
# offres) : différé après le lancement, seul le canal « trajet retour » ouvre.
# Faux en production, vrai ailleurs (développement, tests, CI) pour que le code
# reste exercé. Voir logistics/classic_channel.py.
CLASSIC_CHANNEL_ENABLED = _drapeau('CLASSIC_CHANNEL_ENABLED', not IS_PRODUCTION)


# =============================================================================
# CORS — NOTE: Primary CORS config is defined above (L120-134)
# Duplicate block removed during Go-Live Phase 1 audit (2026-05-15)
# =============================================================================


# =============================================================================
# CACHE CONFIGURATION (Phase 2 Go-Live audit)
# =============================================================================

_redis_url = os.environ.get('REDIS_URL', '')

if _redis_url:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.redis.RedisCache',
            'LOCATION': _redis_url,
            'TIMEOUT': 300,  # 5 min default
            'KEY_PREFIX': 'transporti',
            'OPTIONS': {
                'db': 0,
            },
        }
    }
else:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
            'LOCATION': 'transporti-v1-cache',
            'TIMEOUT': 300,
        }
    }

# Cache TTLs for business logic (seconds)
CACHE_TTL_PROFILE = 120       # 2 min — profile annotations (Avg, Count)
CACHE_TTL_PRICING = 600       # 10 min — pricing grid
CACHE_TTL_DASHBOARD = 60      # 1 min — dashboard stats


# =============================================================================
# JWT CONFIGURATION
# =============================================================================

# User token lifetimes
USER_ACCESS_TOKEN_LIFETIME = timedelta(minutes=30)
USER_REFRESH_TOKEN_LIFETIME = timedelta(days=7)

# Admin token lifetimes (shorter for security)
ADMIN_ACCESS_TOKEN_LIFETIME = timedelta(minutes=15)
ADMIN_REFRESH_TOKEN_LIFETIME = timedelta(hours=1)

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': USER_ACCESS_TOKEN_LIFETIME,
    'REFRESH_TOKEN_LIFETIME': USER_REFRESH_TOKEN_LIFETIME,
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    
    'ALGORITHM': 'HS256',
    'SIGNING_KEY': JWT_SECRET_KEY,  # Separate from Django SECRET_KEY
    
    'AUTH_HEADER_TYPES': ('Bearer',),
    'AUTH_HEADER_NAME': 'HTTP_AUTHORIZATION',
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
    
    'TOKEN_OBTAIN_SERIALIZER': 'rest_framework_simplejwt.serializers.TokenObtainPairSerializer',
}


# =============================================================================
# COMMISSION CONFIGURATION (Single Source of Truth)
# =============================================================================

# Commission rates by job type - ONLY modify here
COMMISSION_RATES = {
    'TRANSPORT': 0.12,     # 12%
    'MOVING': 0.15,        # 15%
    'RETURN_TRIP': 0.08,   # 8% — D13: incentive rate for return-trip missions (pivot)
    'DEFAULT': 0.12,       # Fallback rate
}

# Impact metrics (vision v1.0 §10) — average CO2 emission per km for a light
# truck, used to estimate "tonnes de CO₂ évitées". Adjustable per fleet data.
CO2_KG_PER_KM = float(os.environ.get('CO2_KG_PER_KM', '0.35'))

# Décision L2 — délai au bout duquel un séquestre HELD est libéré sans
# confirmation du client. Source unique : le service
# payments.get_escrow_eligible_for_auto_release et la commande
# auto_release_escrow lisent tous les deux cette valeur (la commande codait
# 72 h en dur, en contradiction avec la décision).
ESCROW_AUTO_RELEASE_HOURS = int(os.environ.get('ESCROW_AUTO_RELEASE_HOURS', '48'))


# =============================================================================
# PAYMENT GATEWAY CONFIGURATION
# =============================================================================

# Gateway mode: 'SANDBOX' (development), 'KONNECT' (production) or
# 'DISABLED' (« espèces seules » : paiement en ligne coupé, payments/online.py).
PAYMENT_GATEWAY = os.environ.get('PAYMENT_GATEWAY', 'SANDBOX')

# Konnect.tn settings (Tunisia's main payment gateway)
KONNECT_API_KEY = os.environ.get('KONNECT_API_KEY', '')
KONNECT_WALLET_ID = os.environ.get('KONNECT_WALLET_ID', '')
KONNECT_API_URL = os.environ.get(
    'KONNECT_API_URL',
    'https://api.preprod.konnect.network/api/v2'
)

# COD threshold — above this amount, digital payment is mandatory.
# Seule source du plafond : les vues le lisent via payments.debt.cod_max_amount()
# (il était auparavant écrit en dur, 300, à sept endroits).
COD_MAX_AMOUNT = Decimal(os.environ.get('COD_MAX_AMOUNT', '300'))

# Plafond de dette de commission (courses payées en espèces). Au-delà, le
# transporteur ne peut plus engager de nouvelle course jusqu'au règlement
# (payments/debt.py). Décision du fondateur du 25/10/2026 : 60 TND par défaut.
COMMISSION_DEBT_LIMIT = Decimal(os.environ.get('COMMISSION_DEBT_LIMIT', '60'))

# Tâches planifiées déclenchées de l'extérieur (cron-job.org ou GitHub
# Actions) : sur l'offre gratuite, pas de service « worker » qui tourne en
# continu. Sans secret, la route est fermée (transporti_core/cron.py).
CRON_SECRET = os.environ.get('CRON_SECRET', '')

# Webhook signature validation (Sprint 2 R4)
# MUST be set in production to prevent forged webhook calls
PAYMENT_WEBHOOK_SECRET = os.environ.get('PAYMENT_WEBHOOK_SECRET', '')

# SECURITY: les trois gardes de production de l'argent.
#
# SECRET_KEY et JWT_SECRET_KEY font crasher le demarrage quand ils gardent leur
# valeur par defaut. Les reglages de paiement, eux, ne le faisaient pas — alors
# que leurs defauts sont tout aussi ininstallables en production :
#
#   * PAYMENT_GATEWAY='SANDBOX' : SandboxGateway.check_status() repond
#     'completed' sans rien demander a personne. Tout paiement reussit, aucun
#     dinar ne bouge, et les sequestres se liberent.
#   * PAYMENT_WEBHOOK_SECRET='' : verify_webhook_signature() retourne sans rien
#     verifier quand le secret est vide, et l'endpoint est public. N'importe qui
#     connaissant une reference peut declarer un paiement abouti.
#   * KONNECT_API_URL par defaut pointe la PREPROD. Passer PAYMENT_GATEWAY a
#     'KONNECT' sans fixer l'URL ne fait donc toujours pas circuler d'argent.
#
# Un defaut de developpement doit empecher le demarrage, jamais se taire.
if IS_PRODUCTION:
    if PAYMENT_GATEWAY == 'SANDBOX':
        raise RuntimeError(
            "CRITICAL: PAYMENT_GATEWAY vaut 'SANDBOX' en production. "
            "La passerelle bac a sable declare tout paiement abouti sans "
            "encaisser. Definir PAYMENT_GATEWAY (ex. 'KONNECT') avant de "
            "deployer."
        )
    # En mode « espèces seules », le webhook refuse tout de lui-même
    # (PaymentWebhookView) : le secret n'est exigé que si l'argent circule.
    if not PAYMENT_WEBHOOK_SECRET and PAYMENT_GATEWAY != 'DISABLED':
        raise RuntimeError(
            "CRITICAL: PAYMENT_WEBHOOK_SECRET est vide en production. "
            "La validation de signature est alors ignoree sur un endpoint "
            "public : un tiers peut declarer un paiement abouti."
        )
    if 'preprod' in KONNECT_API_URL and PAYMENT_GATEWAY == 'KONNECT':
        raise RuntimeError(
            "CRITICAL: KONNECT_API_URL pointe la preproduction en production. "
            f"Valeur actuelle : {KONNECT_API_URL}"
        )

# SECURITY: base, adresse du site et stockage des fichiers. Sans elles, la
# production retombait en silence sur SQLite, des liens en localhost et un
# disque éphémère. Chaque refus nomme la variable et renvoie au guide de mise
# en production (transporti_core/production_guards.py).
if IS_PRODUCTION:
    from transporti_core.production_guards import check_production_environment
    check_production_environment(os.environ)


# =============================================================================
# PUSH NOTIFICATION CONFIGURATION
# =============================================================================

# Push mode: 'SANDBOX' (log only) or 'PRODUCTION' (Firebase Cloud Messaging)
PUSH_NOTIFICATION_MODE = os.environ.get('PUSH_NOTIFICATION_MODE', 'SANDBOX')

# Firebase Cloud Messaging (future — when PUSH_NOTIFICATION_MODE = 'PRODUCTION')
# FCM_SERVICE_ACCOUNT_PATH = os.environ.get('FCM_SERVICE_ACCOUNT_PATH', '')


# =============================================================================
# MOBILE APP CONFIGURATION
# =============================================================================

# Custom URL scheme for mobile deep links (e.g., transporti://reset-password)
MOBILE_APP_SCHEME = os.environ.get('MOBILE_APP_SCHEME', 'transporti')

# Enable mobile deep links in emails (password reset, etc.)
MOBILE_DEEP_LINK_ENABLED = os.environ.get('MOBILE_DEEP_LINK_ENABLED', 'false').lower() in ('true', '1', 'yes')

# =============================================================================
# SOCIAL AUTH (Google & Facebook OAuth)
# =============================================================================

# Google OAuth 2.0 — Client ID from Google Cloud Console
# https://console.cloud.google.com/apis/credentials
GOOGLE_CLIENT_ID = os.environ.get('GOOGLE_CLIENT_ID', '')

# Facebook Login — App credentials from Facebook Developers
# https://developers.facebook.com/apps/
FACEBOOK_APP_ID = os.environ.get('FACEBOOK_APP_ID', '')
FACEBOOK_APP_SECRET = os.environ.get('FACEBOOK_APP_SECRET', '')

# =============================================================================
# EMAIL CONFIGURATION
# =============================================================================

# Default: console backend (prints to terminal in dev)
# Production: set EMAIL_BACKEND to smtp and configure SendGrid/Gmail
EMAIL_BACKEND = os.environ.get(
    'EMAIL_BACKEND',
    'django.core.mail.backends.console.EmailBackend'
)

# SMTP settings (for production with SendGrid)
EMAIL_HOST = os.environ.get('EMAIL_HOST', 'smtp.sendgrid.net')
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', '587'))
EMAIL_USE_TLS = os.environ.get('EMAIL_USE_TLS', 'True').lower() == 'true'
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', 'apikey')
EMAIL_HOST_PASSWORD = os.environ.get('SENDGRID_API_KEY', '')
# Délai max d'une connexion SMTP, en secondes. Sans lui, un port bloqué (Render
# gratuit bloque 25, 465 et 587) faisait attendre la requête jusqu'à ce que la
# plateforme la coupe, au lieu d'échouer vite.
EMAIL_TIMEOUT = int(os.environ.get('EMAIL_TIMEOUT', '10'))
# Les e-mails d'événement partent dans un fil à part, sauf pendant les tests qui
# lisent la boîte d'envoi juste après l'action.
EMAILS_EN_ARRIERE_PLAN = not TESTING

# Défaut neutre : « transporti.tn » appartient à une autre entreprise. En
# production, l'expéditeur vérifié vient de l'environnement (render.yaml).
DEFAULT_FROM_EMAIL = os.environ.get('DEFAULT_FROM_EMAIL', '').strip() or 'noreply@localhost'
# Adresse de contact affichée au bas des e-mails. Vide = la ligne de contact
# n'est pas affichée (aucune adresse inventée sur un domaine qui n'est pas le nôtre).
SUPPORT_EMAIL = os.environ.get('SUPPORT_EMAIL', '').strip()
FRONTEND_URL = os.environ.get('FRONTEND_URL', 'http://localhost:3000')


# =============================================================================
# MONITORING & LOGGING (Phase 3: Sentry + structured logs)
# =============================================================================

# Sentry — only active when DSN is set (production)
_sentry_dsn = os.environ.get('SENTRY_DSN', '')
if _sentry_dsn:
    try:
        import sentry_sdk
        from sentry_sdk.integrations.django import DjangoIntegration
        sentry_sdk.init(
            dsn=_sentry_dsn,
            integrations=[DjangoIntegration()],
            traces_sample_rate=float(os.environ.get('SENTRY_TRACES_RATE', '0.1')),
            send_default_pii=False,
            environment=ENV,
            release=f"transporti@1.0.0",
        )
    except ImportError:
        pass  # sentry-sdk not installed — skip silently

# Structured logging — configuration UNIQUE (l'ancien doublon en double
# définition écrasait le handler fichier ; fusionné ici).
# Console partout ; fichier logs/transporti.log en plus quand DEBUG=False.
_app_handlers = ['console'] if DEBUG else ['console', 'file']

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'verbose': {
            'format': '[{asctime}] {levelname} {name} {module}:{lineno} | {message}',
            'style': '{',
        },
        'json': {
            'format': '{asctime} {levelname} {name} {message}',
            'style': '{',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'verbose',
        },
        'file': {
            'class': 'logging.FileHandler',
            'filename': BASE_DIR / 'logs' / 'transporti.log',
            'formatter': 'verbose',
        },
    },
    'loggers': {
        'transporti': {
            'handlers': _app_handlers,
            'level': 'INFO' if IS_PRODUCTION else 'DEBUG',
            'propagate': False,
        },
        'payments': {
            'handlers': _app_handlers,
            'level': 'INFO',
            'propagate': False,
        },
        'support': {
            'handlers': _app_handlers,
            'level': 'INFO',
            'propagate': False,
        },
        'django': {
            'handlers': ['console'],
            'level': 'WARNING' if IS_PRODUCTION else 'INFO',
            'propagate': False,
        },
        'django.request': {
            'handlers': ['console'],
            'level': 'ERROR',
            'propagate': False,
        },
    },
}

# Create logs directory if it doesn't exist (needed by the file handler)
(BASE_DIR / 'logs').mkdir(exist_ok=True)


# =============================================================================
# STATIC & MEDIA FILES (Phase 3: CDN-ready)
# =============================================================================

STATIC_URL = os.environ.get('STATIC_CDN_URL', '/static/')
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_DIRS = [BASE_DIR / 'static'] if (BASE_DIR / 'static').is_dir() else []

# Media storage — S3-compatible object storage si AWS_STORAGE_BUCKET_NAME est
# défini (production : Backblaze B2, choisi le 27/10/2026 car gratuit sans
# carte bancaire ; tout service S3 marche via AWS_S3_ENDPOINT_URL), sinon
# FileSystemStorage local. IMPORTANT sur Render : le FS est éphémère, les
# uploads sont perdus à chaque redeploy → configurer un bucket en production.
AWS_STORAGE_BUCKET_NAME = os.environ.get('AWS_STORAGE_BUCKET_NAME', '')
if AWS_STORAGE_BUCKET_NAME:
    AWS_ACCESS_KEY_ID = os.environ.get('AWS_ACCESS_KEY_ID', '')
    AWS_SECRET_ACCESS_KEY = os.environ.get('AWS_SECRET_ACCESS_KEY', '')
    AWS_S3_REGION_NAME = os.environ.get('AWS_S3_REGION_NAME', 'auto')
    AWS_S3_ENDPOINT_URL = os.environ.get('AWS_S3_ENDPOINT_URL') or None
    AWS_S3_CUSTOM_DOMAIN = os.environ.get('AWS_S3_CUSTOM_DOMAIN') or None
    AWS_DEFAULT_ACL = None          # bucket privé par défaut
    AWS_QUERYSTRING_AUTH = True     # URLs signées (documents KYC sensibles)
    AWS_S3_FILE_OVERWRITE = False   # pas d'écrasement silencieux
    # Depuis début 2025, boto3 ajoute d'office des sommes de contrôle
    # (x-amz-checksum-crc32…) à chaque envoi. Backblaze B2, comme d'autres
    # services compatibles S3, refuse ces en-têtes (HTTP 400) : aucun fichier
    # ne partirait. « when_required » ne les envoie que si l'opération les
    # exige. Signature v4 imposée : c'est elle qui signe les liens temporaires.
    from botocore.config import Config as _BotoConfig
    AWS_S3_CLIENT_CONFIG = _BotoConfig(
        signature_version='s3v4',
        request_checksum_calculation='when_required',
        response_checksum_validation='when_required',
    )
    _default_storage_backend = "storages.backends.s3boto3.S3Boto3Storage"
else:
    _default_storage_backend = "django.core.files.storage.FileSystemStorage"

STORAGES = {
    "default": {
        "BACKEND": _default_storage_backend,
    },
    "staticfiles": {
        # Compression sans manifeste : la variante « Manifest » réécrit les
        # références des CSS et levait MissingFileError sur une source map
        # absente du paquet DRF (bootstrap.min.css.map) pendant collectstatic.
        "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
    },
}

MEDIA_URL = os.environ.get('MEDIA_CDN_URL', '/media/')
MEDIA_ROOT = BASE_DIR / 'media'

# File upload limits (10 MB max)
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024  # 10MB
FILE_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024  # 10MB


# =============================================================================
# STARTUP SECURITY VALIDATION
# =============================================================================
# This MUST be at the end of settings.py to validate all settings are loaded

# En production : à chaque commande. En développement : sous runserver seulement.
import sys
# Production : TOUJOURS (daphne, migrate, collectstatic…). L'ancienne condition
# « A or B if C else D or E » se lisait « (A or B) if C else (D or E) » : sous
# daphne elle était fausse et la validation ne tournait jamais.
_lance_serveur_dev = 'runserver' in sys.argv
if IS_PRODUCTION or _lance_serveur_dev:
    try:
        from transporti_core.security_validator import validate_production_security, validate_jwt_settings
        # Le module de réglages lui-même, déjà complet à cette ligne.
        _ce_module = sys.modules[__name__]
        validate_production_security(_ce_module)
        validate_jwt_settings(_ce_module)
    except ImportError:
        # Validator not yet available (first migrations, etc.)
        pass

