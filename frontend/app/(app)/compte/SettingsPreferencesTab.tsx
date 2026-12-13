"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Save, CheckCircle, Loader2 } from "lucide-react";
import { type SettingsTab } from "./settingsConfig";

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
  return (
    <>
      {activeTab === "preferences" && (
        <div className="bg-surface rounded-card shadow-card p-6 flex flex-col gap-6">
          <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900">
            Préférences
          </h2>

          <div>
            <label className="label mb-[7px]">Langue</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="field outline-none"
            >
              <option value="fr">Français</option>
              <option value="ar" disabled>
                العربية (Bientôt)
              </option>
              <option value="en" disabled>
                English (Coming soon)
              </option>
            </select>
          </div>

          <div>
            <label className="label mb-[7px]">Devise</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="field outline-none"
            >
              <option value="TND">Dinar Tunisien (TND)</option>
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
              ? "Sauvegarde..."
              : saveStatus === "success"
                ? "Sauvegardé !"
                : "Sauvegarder"}
          </button>
        </div>
      )}
    </>
  );
}
