"""
Vues des comptes, rangées par sujet.

Les routes importent depuis `users.views` : cette adresse ne bouge pas.
"""
from .maintenance import (
    seed_db_view,
)
from .auth import (
    ACCOUNT_LOCKED_MESSAGE,
    RegisterView,
    LoginView,
)
from .profile import (
    ProfileView,
    NotificationPreferenceView,
)
from .account import (
    ChangePasswordView,
    DeleteAccountView,
)
from .dashboard import (
    DashboardStatsView,
)
from .avatar import (
    AVATAR_MAX_DIMENSION,
    AvatarUploadView,
)
from .password_reset import (
    PasswordResetRequestView,
    PasswordResetConfirmView,
)

__all__ = [
    'seed_db_view',
    'ACCOUNT_LOCKED_MESSAGE',
    'RegisterView',
    'LoginView',
    'ProfileView',
    'NotificationPreferenceView',
    'ChangePasswordView',
    'DeleteAccountView',
    'DashboardStatsView',
    'AVATAR_MAX_DIMENSION',
    'AvatarUploadView',
    'PasswordResetRequestView',
    'PasswordResetConfirmView',
]
