"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";

import Link from "next/link";
import { Send, Loader2 } from "lucide-react";

interface ReturnTripSubmitBarProps {
  t: AppTranslationKeys["returnTrip"];
  handleSubmit: () => Promise<void>;
  canSubmit: boolean | "";
  submitting: boolean;
  /** Textes du bouton ; ceux de la publication par défaut. */
  libelle?: string;
  libelleEnCours?: string;
  /** Destination du lien « Annuler ». */
  retour?: string;
}

/** Bouton de publication, ou d'enregistrement en édition. */
export default function ReturnTripSubmitBar({
  t,
  handleSubmit,
  canSubmit,
  submitting,
  libelle = t.btnPublish,
  libelleEnCours = t.btnPublishing,
  retour = "/jobs",
}: ReturnTripSubmitBarProps) {
  return (
    <>
      <div className="mt-6 flex items-center justify-between">
        <Link
          href={retour}
          className="text-sm text-neutral-400 hover:text-neutral-600 transition-colors"
        >
          {t.btnCancel}
        </Link>

        <button
          data-testid="retours-nouveau-submit"
          onClick={handleSubmit}
          disabled={!canSubmit || submitting}
          className="relative inline-flex items-center gap-2 px-8 py-3.5 bg-blue-700 text-white rounded-xl font-semibold text-sm shadow-md shadow-blue-200 hover:shadow-lg hover:shadow-blue-300 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {libelleEnCours}
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              {libelle}
            </>
          )}
        </button>
      </div>
    </>
  );
}
