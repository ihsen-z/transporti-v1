import { useTranslation } from 'react-i18next';
import { useConnectionIssue } from '@/core/api/useConnectionIssue';

/**
 * Phrase à afficher À LA PLACE de « Connexion impossible » quand on connaît la
 * vraie cause d'un échec réseau : appareil hors connexion, ou serveur qui se
 * réveille. `null` sinon — l'écran garde alors son propre message.
 *
 * S'emploie là où une erreur de type `network` est déjà affichée :
 *   kind === 'network' ? (connexion ?? t('…errors.network')) : …
 */
export function useConnectionErrorText(): string | null {
  const { t } = useTranslation();
  const issue = useConnectionIssue();
  if (issue === 'offline') return t('common.offline_action');
  if (issue === 'waking') return t('common.server_waking');
  return null;
}
