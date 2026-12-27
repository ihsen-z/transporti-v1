import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/shared/ui/EmptyState';
import { useConnectionErrorText } from '@/shared/ui/useConnectionErrorText';
import { isTransportFailure } from '@/core/api/serverWake';

// État d'ERREUR d'une liste : le chargement a échoué et rien n'est en cache.
//
// Il existe parce que les listes n'avaient que deux branches, « chargement » et
// « liste » : une panne réseau tombait dans la seconde et affichait l'état
// vide. Un transporteur lisait « Aucune demande » alors que rien n'avait été
// chargé — pire qu'un écran blanc, parce que c'est faux.
//
// Même gabarit que l'état vide (EmptyState) : aucun style nouveau.
interface Props {
  onRetry: () => void;
  testID?: string;
}

export function LoadError({ onRetry, testID = 'load-error' }: Props) {
  const { t } = useTranslation();
  // Hors connexion ou serveur qui se réveille : on dit la vraie cause.
  const connexion = useConnectionErrorText();

  return (
    <EmptyState
      testID={testID}
      icon="circle-alert"
      title={t('common.load_error.title')}
      subtitle={connexion ?? t('common.load_error.body')}
      ctaLabel={t('common.retry')}
      onCta={onRetry}
    />
  );
}

/** Ce qu'il faut d'une requête React Query pour savoir si elle a échoué à vide. */
interface LoadableQuery {
  isError?: boolean;
  data?: unknown;
  error?: unknown;
  fetchStatus?: string;
}

/**
 * Vrai quand il n'y a RIEN à montrer et que ce n'est pas un chargement :
 * la requête a échoué, ou elle est en pause faute de réseau. Avec des données
 * en cache, on garde la liste (le bandeau « Hors ligne » dit qu'elle date).
 */
export function loadFailed(query: LoadableQuery): boolean {
  if (query.data !== undefined) return false;
  return query.isError === true || query.fetchStatus === 'paused';
}

/**
 * Vrai quand le SERVEUR a répondu que la page n'existe pas (ou plus) : lien
 * expiré, mission supprimée. Une panne réseau n'en est pas une — la confondre
 * affichait « Cette page n'est pas accessible » sur un simple délai dépassé.
 */
export function routeMissing(query: LoadableQuery): boolean {
  return query.isError === true && !isTransportFailure(query.error);
}
