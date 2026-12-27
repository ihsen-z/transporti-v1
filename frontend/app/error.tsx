"use client";

import { useEffect } from "react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import EcranErreur from "./EcranErreur";

/**
 * Erreur dans une page publique (accueil, aide, connexion...).
 *
 * Sans ce fichier, Next.js affichait son écran d'erreur brut, en anglais.
 * L'espace connecté et l'administration gardent leur propre `error.tsx`, qui
 * s'affiche à l'intérieur de leur coquille.
 */
export default function ErreurRacine({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useAppI18n();

  useEffect(() => {
    console.error("[Transporti] Erreur de page :", error);
  }, [error]);

  return (
    <EcranErreur
      titre={t.errors.pageError}
      description={t.errors.pageErrorDesc}
      libelleReessayer={t.errors.retry}
      libelleAccueil={t.errors.backHome}
      libelleReference={t.ecrans.commun.reference}
      reference={error.digest}
      onReessayer={reset}
    />
  );
}
