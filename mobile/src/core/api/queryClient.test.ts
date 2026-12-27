import { queryClient } from './queryClient';
import { queryRetry, queryRetryDelay } from './serverWake';

// MMKV (cache persisté) n'a pas de module natif sous Jest ; seule la constante
// de durée de vie est lue ici.
jest.mock('./queryPersister', () => ({ CACHE_MAX_AGE: 1000 }));

describe('queryClient : réglages par défaut', () => {
  const { queries, mutations } = queryClient.getDefaultOptions();

  it('exécute les mutations même hors réseau, pour échouer TOUT DE SUITE', () => {
    // En `online` (défaut), « Accepter » lancé hors réseau restait en pause
    // puis partait seul au retour de la connexion, des minutes plus tard.
    expect(mutations?.networkMode).toBe('always');
  });

  it('ne rejoue JAMAIS une mutation automatiquement', () => {
    // Rejouer « Livraison terminée » ou un paiement risque de l'exécuter deux
    // fois. Absent = 0 reprise (défaut de React Query pour les mutations).
    expect(mutations?.retry).toBeUndefined();
  });

  it('confie la reprise des lectures au module de réveil du serveur', () => {
    expect(queries?.retry).toBe(queryRetry);
    expect(queries?.retryDelay).toBe(queryRetryDelay);
  });
});
