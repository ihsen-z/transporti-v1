"use client";

import { useId } from "react";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Save, CheckCircle, Loader2 } from "lucide-react";
import { type SettingsTab } from "./settingsConfig";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface SettingsPreferencesTabProps {
  activeTab: SettingsTab;
  language: string;
  setLanguage: Dispatch<SetStateAction<string>>;
  currency: string;
  setCurrency: Dispatch<SetStateAction<string>>;
  handleSavePreferences: () => Promise<void>;
  prefsSaving: boolean;
  saveStatus: "idle" | "success" | "error";
}

/** Langue et préférences d'affichage. */
export default function SettingsPreferencesTab({
  activeTab,
  language,
  setLanguage,
  currency,
  setCurrency,
  handleSavePreferences,
  prefsSaving,
  saveStatus,
}: SettingsPreferencesTabProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { t } = useAppI18n();
  return (
    <>
      {activeTab === "preferences" && (
        <div className="bg-surface rounded-card shadow-card p-6 flex flex-col gap-6">
          <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900">
            {t.settings.preferencesTab}
          </h2>

          <div>
            <label htmlFor={`${uid}-langue`} className="label mb-[7px]">
              {t.settings.language}
            </label>
            <select
              id={`${uid}-langue`}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="field outline-none"
            >
              <option value="fr">Français</option>
              <option value="ar">العربية</option>
            </select>
          </div>

          <div>
            <label htmlFor={`${uid}-devise`} className="label mb-[7px]">
              {t.settings.currency}
            </label>
            <select
              id={`${uid}-devise`}
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="field outline-none"
            >
              <option value="TND">{t.ecrans.compte.dinar}</option>
            </select>
          </div>

          <button
            onClick={handleSavePreferences}
            disabled={prefsSaving}
            className="flex items-center gap-2 px-6 py-3 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {prefsSaving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : saveStatus === "success" ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            {prefsSaving
              ? t.ecrans.compte.sauvegarde
              : saveStatus === "success"
                ? t.ecrans.compte.sauvegardeOk
                : t.ecrans.compte.sauvegarder}
          </button>
        </div>
      )}
    </>
  );
}
