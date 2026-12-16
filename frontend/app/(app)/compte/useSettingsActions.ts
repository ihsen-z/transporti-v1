import type { AppLocale } from "@/lib/i18n/useAppI18n";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { useState } from "react";
import { ApiError } from "@/lib/api/client";
import {
  changePassword,
  updateLanguagePreference,
  updateNotificationPreferences,
} from "@/lib/services/account";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface useSettingsActionsOptions {
  setSaveStatus: Dispatch<SetStateAction<"idle" | "success" | "error">>;
  setErrorMessage: Dispatch<SetStateAction<string>>;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  setCurrentPassword: Dispatch<SetStateAction<string>>;
  setNewPassword: Dispatch<SetStateAction<string>>;
  setConfirmPassword: Dispatch<SetStateAction<string>>;
  notifEmail: boolean;
  notifPush: boolean;
  notifSms: boolean;
  notifNewOffer: boolean;
  notifBooking: boolean;
  notifMessage: boolean;
  language: string;
  setLocale: (locale: AppLocale) => void;
}

/** Enregistrement du profil, du mot de passe, des notifications et des préférences. */
export function useSettingsActions({
  setSaveStatus,
  setErrorMessage,
  currentPassword,
  newPassword,
  confirmPassword,
  setCurrentPassword,
  setNewPassword,
  setConfirmPassword,
  notifEmail,
  notifPush,
  notifSms,
  notifNewOffer,
  notifBooking,
  notifMessage,
  language,
  setLocale,
}: useSettingsActionsOptions) {
  const { t } = useAppI18n();
  // ─── Change Password (real API) ─────────────────────────────────────
  const [pwSaving, setPwSaving] = useState(false);
  const [pwStatus, setPwStatus] = useState<"idle" | "success" | "error">(
    "idle",
  );
  const [pwError, setPwError] = useState("");

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || newPassword !== confirmPassword)
      return;
    setPwSaving(true);
    setPwStatus("idle");
    setPwError("");

    try {
      await changePassword(currentPassword, newPassword);
      setPwStatus("success");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPwStatus("idle"), 4000);
    } catch (err) {
      setPwStatus("error");
      if (err instanceof ApiError && err.body) {
        const msgs = Object.values(err.body).flat();
        setPwError(String(msgs[0] || t.ecrans.compte.motDePasseErreur));
      } else {
        setPwError(t.ecrans.compte.erreurReseau);
      }
      setTimeout(() => setPwStatus("idle"), 5000);
    } finally {
      setPwSaving(false);
    }
  };

  // ─── Save notification preferences (real API) ────────────────────
  const [, setNotifSaving] = useState(false);
  const handleSaveNotifications = async () => {
    setNotifSaving(true);
    setSaveStatus("idle");
    setErrorMessage(""); // l'essai précédent ne doit pas rester affiché
    try {
      await updateNotificationPreferences({
        email_enabled: notifEmail,
        push_enabled: notifPush,
        sms_enabled: notifSms,
        notify_new_offer: notifNewOffer,
        notify_offer_accepted: notifBooking,
        notify_new_message: notifMessage,
      });
      setSaveStatus("success");
      setTimeout(() => setSaveStatus("idle"), 3000);
    } catch {
      setSaveStatus("error");
      setErrorMessage(t.ecrans.compte.preferencesErreur);
      setTimeout(() => setSaveStatus("idle"), 4000);
    } finally {
      setNotifSaving(false);
    }
  };

  // ─── Save language/currency preferences ───────────────────────────
  const [prefsSaving, setPrefsSaving] = useState(false);
  const handleSavePreferences = async () => {
    setPrefsSaving(true);
    setSaveStatus("idle");
    setErrorMessage("");
    try {
      await updateLanguagePreference(language);
      setLocale(language === "ar" ? "ar" : "fr");
      setSaveStatus("success");
      setTimeout(() => setSaveStatus("idle"), 3000);
    } catch {
      setSaveStatus("error");
      setErrorMessage(t.ecrans.compte.preferencesErreur);
      setTimeout(() => setSaveStatus("idle"), 4000);
    } finally {
      setPrefsSaving(false);
    }
  };

  return {
    handleSaveNotifications,
    pwStatus,
    pwError,
    handleChangePassword,
    pwSaving,
    handleSavePreferences,
    prefsSaving,
  };
}
