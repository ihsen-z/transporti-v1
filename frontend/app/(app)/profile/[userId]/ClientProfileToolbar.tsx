"use client";

import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { Loader2, ArrowLeft, Pencil, Save, X } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ClientProfileToolbarProps {
  router: AppRouterInstance;
  isOwner: boolean;
  editing: boolean;
  startEditing: () => void;
  cancelEditing: () => void;
  handleSave: () => Promise<void>;
  saving: boolean;
}

/** Barre du haut : retour et boutons de modification pour le propriétaire. */
export default function ClientProfileToolbar({
  router,
  isOwner,
  editing,
  startEditing,
  cancelEditing,
  handleSave,
  saving,
}: ClientProfileToolbarProps) {
  const { t } = useAppI18n();
  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 text-neutral-500 hover:text-neutral-700 text-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:-scale-x-100" />
          {t.common.back}
        </button>

        {isOwner && !editing && (
          <button
            onClick={startEditing}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 text-white rounded-xl font-semibold hover:bg-amber-700 transition-all shadow-md hover:shadow-lg text-sm"
          >
            <Pencil className="w-4 h-4" />
            {t.ecrans.profilClient.modifier}
          </button>
        )}

        {editing && (
          <div className="flex items-center gap-2">
            <button
              onClick={cancelEditing}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-neutral-600 bg-neutral-100 rounded-xl text-sm font-medium hover:bg-neutral-200 transition-colors"
            >
              <X className="w-4 h-4" />
              {t.common.cancel}
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-amber-600 text-white rounded-xl font-semibold hover:bg-amber-700 transition-all shadow-md text-sm disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {t.common.save}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
