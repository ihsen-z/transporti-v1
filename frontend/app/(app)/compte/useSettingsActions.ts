import type { AuthUser } from "@/lib/auth";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { useState } from "react";
import { ApiError } from "@/lib/api/client";
import {
  changePassword,
  updateLanguagePreference,
  updateNotificationPreferences,
  updateProfile,
} from "@/lib/services/account";

interface useSettingsActionsOptions {
  setSaving: Dispatch<SetStateAction<boolean>>;
  setSaveStatus: Dispatch<SetStateAction<"idle" | "success" | "error">>;
  setErrorMessage: Dispatch<SetStateAction<string>>;
  firstName: string;
  lastName: string;
  phone: string;
  governorate: string;
  updateUser: (updates: Partial<AuthUser>) => void;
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
}

/** Enregistrement du profil, du mot de passe, des notifications et des préférences. */
export function useSettingsActions({
  setSaving,
  setSaveStatus,
  setErrorMessage,
  firstName,
  lastName,
  phone,
  governorate,
  updateUser,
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
}: useSettingsActionsOptions) {
  // ─── Save profile to API ──────────────────────────────────────────────
  const handleSaveProfile = async () => {
    setSaving(true);
    setSaveStatus("idle");
    setErrorMessage("");

    try {
      const utilisateur = await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.trim() || null,
        profile: { address_summary: governorate },
      });

      // Update local auth context with new data
      updateUser({
        first_name: utilisateur.first_name,
        last_name: utilisateur.last_name,
        name: `${utilisateur.first_name} ${utilisateur.last_name}`,
        phone: utilisateur.phone,
      });

      setSaveStatus("success");
      setTimeout(() => setSaveStatus("idle"), 3000);
    } catch (err) {
      setSaveStatus("error");
      if (err instanceof ApiError && err.body) {
        const messages = Object.values(err.body).flat();
        setErrorMessage(String(messages[0] || "Erreur lors de la sauvegarde."));
      } else {
        setErrorMessage("Erreur réseau. Veuillez réessayer.");
      }
      setTimeout(() => setSaveStatus("idle"), 5000);
    } finally {
      setSaving(false);
    }
  };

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
        setPwError(String(msgs[0] || "Erreur lors du changement."));
      } else {
        setPwError("Erreur réseau. Veuillez réessayer.");
      }
      setTimeout(() => setPwStatus("idle"), 5000);
    } finally {
      setPwSaving(false);
    }
  };

  // ─── Save notification preferences (real API) ────────────────────
  const [notifSaving, setNotifSaving] = useState(false);
  const handleSaveNotifications = async () => {
    setNotifSaving(true);
    setSaveStatus("idle");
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
      setErrorMessage("Erreur lors de la sauvegarde des préférences.");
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
    try {
      await updateLanguagePreference(language);
      setSaveStatus("success");
      setTimeout(() => setSaveStatus("idle"), 3000);
    } catch {
      setSaveStatus("error");
      setErrorMessage("Erreur lors de la sauvegarde des préférences.");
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
