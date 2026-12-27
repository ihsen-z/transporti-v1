import { create } from 'zustand';
import { tokenService } from './tokenService';
import { revokeRefreshToken } from './serverLogout';
import { queryClient } from '@/core/api/queryClient';
import { clearPersistedQueries } from '@/core/api/queryPersister';
import { unregisterDevice } from '@/core/push/unregisterDevice';

// Rôles portés par l'utilisateur backend (l'autorisation reste autoritative
// côté serveur via RequireRole ; le mobile ne fait que de l'affichage conditionnel).
export type UserRole = 'CLIENT' | 'TRANSPORTER' | 'ADMIN' | 'MODERATOR';

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  isVerified: boolean;
  firstName: string;
  lastName: string;
  phone: string;
  // Statut de vérification confiance (transporteurs) ; null sinon.
  verificationStatus: string | null;
  // URL de la photo de profil ; null si non définie (initiale affichée).
  avatarUrl: string | null;
}

type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated';

interface AuthState {
  user: AuthUser | null;
  status: AuthStatus;
  hydrate: () => Promise<void>;
  setSession: (user: AuthUser, access: string, refresh: string) => Promise<void>;
  // Renseigne le profil sans toucher aux tokens (ex : rechargement au boot).
  setUser: (user: AuthUser) => void;
  logout: () => Promise<void>;
}

// État d'auth client. L'état vit en mémoire ; les tokens sont persistés de
// façon sécurisée via tokenService (Keystore/Keychain), et les données serveur
// (dont le profil) le sont par le cache React Query adossé à MMKV.
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: 'idle',
  async hydrate() {
    set({ status: 'loading' });
    const access = await tokenService.getAccess();
    // Le profil complet (/auth/profile) sera rechargé en S1.
    set({ status: access ? 'authenticated' : 'unauthenticated' });
  },
  async setSession(user, access, refresh) {
    await tokenService.setTokens(access, refresh);
    set({ user, status: 'authenticated' });
  },
  setUser(user) {
    set({ user });
  },
  async logout() {
    // Révocation serveur du jeton, lancée AVANT l'effacement local (il faut
    // encore le lire) mais jamais attendue : sans réseau, la déconnexion locale
    // doit se faire quand même. `revokeRefreshToken` n'échoue jamais.
    const [refresh, access] = await Promise.all([
      tokenService.getRefresh().catch(() => null),
      tokenService.getAccess().catch(() => null),
    ]);
    // Même règle pour le push : ce téléphone ne doit plus recevoir les
    // notifications du compte qui le quitte. Le serveur exige le jeton d'accès,
    // donc l'appel part AVANT l'effacement — et avant la révocation ci-dessous.
    // Jamais attendu : `unregisterDevice` n'échoue pas et a son propre délai.
    void unregisterDevice(access);
    void revokeRefreshToken(refresh, access);
    await tokenService.clear();
    // Le cache React Query est persisté dans MMKV, en clair : sans cette purge,
    // les données du compte précédent (messages, trajets, téléphones) seraient
    // réhydratées au prochain démarrage. Placé ici, et pas dans l'écran profil,
    // pour couvrir aussi la déconnexion déclenchée par l'intercepteur 401.
    queryClient.clear();
    clearPersistedQueries();
    set({ user: null, status: 'unauthenticated' });
  },
}));
