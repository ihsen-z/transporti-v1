import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getSavedLocale, useAppI18n } from "@/lib/i18n/useAppI18n";
import { updateLanguagePreference } from "@/lib/services/account";

const CLE_SYNCHRO = "transporti-lang-synced";

/**
 * Dit au serveur dans quelle langue écrire à cette personne (push, e-mails).
 *
 * Envoyé une fois par choix de langue, pas à chaque visite : sinon le site,
 * ouvert en français par défaut, écraserait l'arabe choisi dans l'application.
 * Pour la même raison, rien ne part tant qu'aucune langue n'a été choisie ici.
 */
export function useSyncLanguage(): void {
  const { user } = useAuth();
  const { locale } = useAppI18n();
  const userId = user?.id;

  useEffect(() => {
    // Au premier rendu `locale` vaut « fr » avant la lecture du choix enregistré.
    if (!userId || getSavedLocale() !== locale) return;
    const marque = `${userId}:${locale}`;
    if (localStorage.getItem(CLE_SYNCHRO) === marque) return;

    updateLanguagePreference(locale)
      .then(() => localStorage.setItem(CLE_SYNCHRO, marque))
      // Sans gravité : la prochaine page réessaiera.
      .catch(() => undefined);
  }, [userId, locale]);
}
