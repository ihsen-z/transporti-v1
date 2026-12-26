"use client";

import { useId } from "react";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import {
  CheckCircle,
  Eye,
  EyeOff,
  Lock,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { type SettingsTab } from "./settingsConfig";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface SettingsSecurityTabProps {
  activeTab: SettingsTab;
  showPasswords: boolean;
  currentPassword: string;
  setCurrentPassword: Dispatch<SetStateAction<string>>;
  setShowPasswords: Dispatch<SetStateAction<boolean>>;
  newPassword: string;
  setNewPassword: Dispatch<SetStateAction<string>>;
  confirmPassword: string;
  setConfirmPassword: Dispatch<SetStateAction<string>>;
  pwStatus: "idle" | "success" | "error";
  pwError: string;
  handleChangePassword: () => Promise<void>;
  pwSaving: boolean;
}

/** Changement de mot de passe. */
export default function SettingsSecurityTab({
  activeTab,
  showPasswords,
  currentPassword,
  setCurrentPassword,
  setShowPasswords,
  newPassword,
  setNewPassword,
  confirmPassword,
  setConfirmPassword,
  pwStatus,
  pwError,
  handleChangePassword,
  pwSaving,
}: SettingsSecurityTabProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { t } = useAppI18n();
  return (
    <>
      {activeTab === "security" && (
        <div className="bg-surface rounded-card shadow-card p-6 flex flex-col gap-6">
          <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900">
            {t.settings.changePassword}
          </h2>

          <div>
            <label htmlFor={`${uid}-actuel`} className="label mb-[7px]">
              {t.settings.currentPassword}
            </label>
            <div className="relative">
              <input
                id={`${uid}-actuel`}
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="field pe-10 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPasswords(!showPasswords)}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
              >
                {showPasswords ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor={`${uid}-nouveau`} className="label mb-[7px]">
                {t.settings.newPassword}
              </label>
              <input
                id={`${uid}-nouveau`}
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="field outline-none"
              />
            </div>
            <div>
              <label htmlFor={`${uid}-confirmation`} className="label mb-[7px]">
                {t.common.confirm}
              </label>
              <input
                id={`${uid}-confirmation`}
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="field outline-none"
              />
            </div>
          </div>

          {newPassword &&
            confirmPassword &&
            newPassword !== confirmPassword && (
              <p className="text-sm text-error-500">
                {t.ecrans.compte.motsDePasseDifferents}
              </p>
            )}

          {/* Password status messages */}
          {pwStatus === "success" && (
            <div className="flex items-center gap-2 p-3 bg-green-50 rounded-tile text-green-700 text-sm">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              {t.settings.passwordChanged}
            </div>
          )}
          {pwStatus === "error" && (
            <div className="flex items-center gap-2 p-3 bg-error-50 border border-error-200 rounded-xl text-error-700 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {pwError}
            </div>
          )}

          <button
            onClick={handleChangePassword}
            disabled={
              pwSaving ||
              !currentPassword ||
              !newPassword ||
              newPassword !== confirmPassword
            }
            className="flex items-center gap-2 px-6 py-3 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {pwSaving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : pwStatus === "success" ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <Lock className="w-5 h-5" />
            )}
            {pwSaving
              ? t.ecrans.compte.miseAJour
              : pwStatus === "success"
                ? t.ecrans.compte.modifie
                : t.ecrans.compte.mettreAJourMotDePasse}
          </button>
        </div>
      )}
    </>
  );
}
