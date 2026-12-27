import axios from 'axios';
import { env } from '@/core/env';
import { reportError } from '@/core/observability';
import { pushTokenStore } from './pushTokenStore';

// Désenregistrement du téléphone à la déconnexion :
// `DELETE notifications/devices/<jeton>/`. Sans lui, le serveur continue
// d'envoyer à ce téléphone les notifications du compte qui vient de le quitter.
//
// Au mieux, jamais bloquant, comme `revokeRefreshToken` : la déconnexion locale
// doit réussir hors ligne. Cette fonction n'échoue donc jamais.
//
// Appel « nu » (axios direct) pour la même raison que `serverLogout` :
// `apiClient` importe le store d'auth (cycle), et un 401 ici relancerait un
// rafraîchissement de session en pleine déconnexion.
const DELAI_MS = 4_000;

export async function unregisterDevice(access: string | null): Promise<void> {
  try {
    // Lu puis oublié tout de suite : le compte suivant sur ce téléphone ne doit
    // pas hériter du jeton mémorisé pour celui-ci.
    const pushToken = pushTokenStore.get();
    pushTokenStore.clear();
    // Sans jeton d'accès, le serveur répondrait 401 : inutile d'essayer.
    if (!pushToken || !access) return;
    // Un jeton Expo contient des crochets : on l'encode pour le chemin.
    await axios.delete(
      `${env.apiBaseUrl}/notifications/devices/${encodeURIComponent(pushToken)}/`,
      { timeout: DELAI_MS, headers: { Authorization: `Bearer ${access}` } },
    );
  } catch (err) {
    // 404 = jeton déjà inactif côté serveur : le but est atteint, rien à dire.
    if (axios.isAxiosError(err) && err.response?.status === 404) return;
    reportError(err instanceof Error ? err : new Error('push unregistration failed'));
  }
}
