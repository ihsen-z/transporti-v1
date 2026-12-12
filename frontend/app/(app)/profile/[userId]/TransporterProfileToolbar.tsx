"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { ArrowLeft, Loader2, Pencil, Heart, Save, X } from "lucide-react";

interface TransporterProfileToolbarProps {
  router: AppRouterInstance;
  t_i18n: AppTranslationKeys;
  isOwner: boolean;
  estClient: boolean;
  basculerFavori: () => Promise<void>;
  favoriEnCours: boolean;
  estFavori: boolean;
  editing: boolean;
  startEditing: () => void;
  cancelEditing: () => void;
  handleSave: () => Promise<void>;
  saving: boolean;
}

/** Barre du haut : retour, favori, et boutons de modification pour le propriétaire. */
export default function TransporterProfileToolbar({
  router,
  t_i18n,
  isOwner,
  estClient,
  basculerFavori,
  favoriEnCours,
  estFavori,
  editing,
  startEditing,
  cancelEditing,
  handleSave,
  saving,
}: TransporterProfileToolbarProps) {
  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() =>
            window.history.length > 1
              ? router.back()
              : router.push("/dashboard")
          }
          className="inline-flex items-center gap-2 text-sm text-neutral-500 hover:text-neutral-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:-scale-x-100" />
          {t_i18n.profile.back}
        </button>

        {!isOwner && estClient && (
          <button
            data-testid="profil-favori"
            onClick={() => void basculerFavori()}
            disabled={favoriEnCours}
            aria-pressed={estFavori}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 ${
              estFavori
                ? "bg-error-50 border border-error-200 text-error-700 hover:bg-error-100"
                : "bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
            }`}
          >
            <Heart
              className={`w-4 h-4 ${estFavori ? "fill-red-600 text-error-600" : ""}`}
              aria-hidden="true"
            />
            {estFavori ? t_i18n.favorites.remove : t_i18n.favorites.add}
          </button>
        )}

        {isOwner && !editing && (
          <button
            onClick={startEditing}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-xl text-sm font-semibold hover:bg-brand-700 transition-colors shadow-md"
          >
            <Pencil className="w-4 h-4" />
            {t_i18n.settings.editProfile}
          </button>
        )}

        {isOwner && editing && (
          <div className="flex items-center gap-2">
            <button
              onClick={cancelEditing}
              className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-100 text-neutral-600 rounded-xl text-sm font-semibold hover:bg-neutral-200 transition-colors"
            >
              <X className="w-4 h-4" />
              {t_i18n.common.cancel}
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 bg-blue-700 text-white rounded-xl text-sm font-semibold hover:bg-blue-800 transition-colors shadow-md disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {t_i18n.common.save}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
