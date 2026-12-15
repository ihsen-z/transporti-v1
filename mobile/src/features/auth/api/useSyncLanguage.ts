import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/client';
import { useAuthStore } from '@/core/auth/authStore';
import { langueActuelle } from '@/core/i18n/langStorage';
import { appStorage } from '@/core/storage/appStorage';

const CLE_SYNCHRO = 'transporti.lang.synced';

/**
 * Dit au serveur dans quelle langue écrire à cette personne : un push s'affiche
 * application fermée, c'est donc lui qui le rédige.
 *
 * Envoyé une fois par compte et par langue, pas à chaque lancement : un choix
 * fait plus tard sur le site ne doit pas être écrasé.
 */
export function useSyncLanguage(): void {
  const userId = useAuthStore((s) => s.user?.id);
  const { i18n } = useTranslation();
  const langue = langueActuelle(i18n.language);

  useEffect(() => {
    if (userId === undefined) return;
    const marque = `${userId}:${langue}`;
    if (appStorage.getString(CLE_SYNCHRO) === marque) return;

    apiClient
      .put('auth/profile/', { profile: { language_pref: langue } })
      .then(() => appStorage.setString(CLE_SYNCHRO, marque))
      // Sans gravité : le prochain lancement réessaiera.
      .catch(() => undefined);
  }, [userId, langue]);
}
