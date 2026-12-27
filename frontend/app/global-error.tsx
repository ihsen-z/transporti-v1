"use client";

import { useEffect, useState } from "react";
import "./globals.css";
import { fr } from "@/lib/i18n/locales/fr";
import { getSavedLocale, type AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import EcranErreur from "./EcranErreur";

/**
 * Dernier filet : erreur dans le layout racine lui-même.
 *
 * Cet écran REMPLACE le layout racine (d'où ses propres <html> et <body>) :
 * aucun fournisseur n'est monté, ni dictionnaire ni session. Il relit donc
 * lui-même la langue choisie et charge l'arabe à la demande ; le français,
 * déjà dans le lot, s'affiche en attendant et si ce chargement échoue aussi.
 */
export default function ErreurGlobale({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [t, setT] = useState<AppTranslationKeys>(fr);

  useEffect(() => {
    console.error("[Transporti] Erreur globale :", error);
  }, [error]);

  useEffect(() => {
    if (getSavedLocale() !== "ar") return;
    let actif = true;
    import("@/lib/i18n/locales/ar")
      .then((module) => {
        if (actif) setT(module.ar);
      })
      // Sans gravité : l'écran reste en français.
      .catch(() => undefined);
    return () => {
      actif = false;
    };
  }, []);

  return (
    <html lang={t.locale} dir={t.dir}>
      <body>
        <EcranErreur
          titre={t.errors.errorOccurred}
          description={t.errors.somethingWrong}
          libelleReessayer={t.errors.retry}
          libelleAccueil={t.errors.backHome}
          libelleReference={t.ecrans.commun.reference}
          reference={error.digest}
          onReessayer={reset}
        />
      </body>
    </html>
  );
}
