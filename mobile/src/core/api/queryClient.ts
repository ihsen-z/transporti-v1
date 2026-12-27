import { QueryClient } from '@tanstack/react-query';
import { CACHE_MAX_AGE } from './queryPersister';
import { queryRetry, queryRetryDelay } from './serverWake';

// Client React Query partagé (état serveur). L'état client (auth, préférences)
// reste dans les stores Zustand — pas de mélange des deux responsabilités.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Une reprise en temps normal ; pendant le réveil du serveur, plusieurs
      // reprises à délai progressif (voir serverWake.ts) : les 15 s d'un appel
      // ne suffisent pas à un serveur qui met jusqu'à une minute à répondre.
      retry: queryRetry,
      retryDelay: queryRetryDelay,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Aligné sur la durée de vie du cache persisté : avec le gcTime par
      // défaut (5 min), les requêtes inactives seraient supprimées de la
      // mémoire avant d'avoir pu être écrites dans MMKV.
      gcTime: CACHE_MAX_AGE,
    },
    mutations: {
      // Par défaut (`online`), une action lancée hors réseau reste EN PAUSE :
      // « Accepter » ou « Livraison terminée » tournaient sans fin, puis
      // partaient seules au retour du réseau, parfois plusieurs minutes plus
      // tard. `always` (doc TanStack Query v5, « Network Mode ») exécute tout
      // de suite : l'appel échoue aussitôt et l'écran affiche son erreur.
      // Aucune reprise automatique pour autant : `retry` reste à 0.
      networkMode: 'always',
    },
  },
});
