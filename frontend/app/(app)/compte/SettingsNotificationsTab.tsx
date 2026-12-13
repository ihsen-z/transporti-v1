"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Save, CheckCircle } from "lucide-react";
import { type SettingsTab } from "./settingsConfig";

interface SettingsNotificationsTabProps {
  activeTab: SettingsTab;
  Toggle: ({
    checked,
    onChange,
  }: {
    checked: boolean;
    onChange: (v: boolean) => void;
  }) => JSX.Element;
  notifEmail: boolean;
  setNotifEmail: Dispatch<SetStateAction<boolean>>;
  notifPush: boolean;
  setNotifPush: Dispatch<SetStateAction<boolean>>;
  notifSms: boolean;
  setNotifSms: Dispatch<SetStateAction<boolean>>;
  notifNewOffer: boolean;
  setNotifNewOffer: Dispatch<SetStateAction<boolean>>;
  notifBooking: boolean;
  setNotifBooking: Dispatch<SetStateAction<boolean>>;
  notifMessage: boolean;
  setNotifMessage: Dispatch<SetStateAction<boolean>>;
  handleSaveNotifications: () => Promise<void>;
  saveStatus: "idle" | "success" | "error";
}

/** Réglages des notifications. */
export default function SettingsNotificationsTab({
  activeTab,
  Toggle,
  notifEmail,
  setNotifEmail,
  notifPush,
  setNotifPush,
  notifSms,
  setNotifSms,
  notifNewOffer,
  setNotifNewOffer,
  notifBooking,
  setNotifBooking,
  notifMessage,
  setNotifMessage,
  handleSaveNotifications,
  saveStatus,
}: SettingsNotificationsTabProps) {
  return (
    <>
      {activeTab === "notifications" && (
        <div className="bg-surface rounded-card shadow-card p-6 flex flex-col gap-6">
          <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900">
            Canaux de notification
          </h2>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium text-neutral-900">Email</p>
                <p className="text-xs text-neutral-500">
                  Recevez les notifications par email
                </p>
              </div>
              <Toggle checked={notifEmail} onChange={setNotifEmail} />
            </div>
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium text-neutral-900">
                  Notifications push
                </p>
                <p className="text-xs text-neutral-500">
                  Notifications dans le navigateur
                </p>
              </div>
              <Toggle checked={notifPush} onChange={setNotifPush} />
            </div>
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium text-neutral-900">SMS</p>
                <p className="text-xs text-neutral-500">
                  Alertes importantes par SMS
                </p>
              </div>
              <Toggle checked={notifSms} onChange={setNotifSms} />
            </div>
          </div>

          <hr className="border-neutral-100" />

          <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900">
            Types de notification
          </h2>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium text-neutral-900">
                  Nouvelles offres
                </p>
                <p className="text-xs text-neutral-500">
                  Quand un transporteur soumet une offre
                </p>
              </div>
              <Toggle checked={notifNewOffer} onChange={setNotifNewOffer} />
            </div>
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium text-neutral-900">
                  Réservations
                </p>
                <p className="text-xs text-neutral-500">
                  Confirmation et mises à jour
                </p>
              </div>
              <Toggle checked={notifBooking} onChange={setNotifBooking} />
            </div>
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium text-neutral-900">Messages</p>
                <p className="text-xs text-neutral-500">
                  Nouveaux messages reçus
                </p>
              </div>
              <Toggle checked={notifMessage} onChange={setNotifMessage} />
            </div>
          </div>

          <button
            onClick={handleSaveNotifications}
            className="flex items-center gap-2 px-6 py-3 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700 transition-colors"
          >
            {saveStatus === "success" ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            {saveStatus === "success"
              ? "Sauvegardé !"
              : "Sauvegarder les préférences"}
          </button>
        </div>
      )}
    </>
  );
}
