"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { getMediaUrl } from "@/lib/imageUtils";
import { useAuth } from "@/hooks/useAuth";

import { getNotificationPreferences, getProfile } from "@/lib/services/account";
import { AlertCircle, MapPin, Loader2, Pencil } from "lucide-react";
import Link from "next/link";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { TABS, type SettingsTab } from "./settingsConfig";
import { useSettingsActions } from "./useSettingsActions";
import SettingsTabsNav from "./SettingsTabsNav";
import SettingsNotificationsTab from "./SettingsNotificationsTab";
import SettingsSecurityTab from "./SettingsSecurityTab";
import DeleteAccountCard from "./DeleteAccountCard";
import SettingsPreferencesTab from "./SettingsPreferencesTab";
import { useVilles } from "@/lib/i18n/textesServeur";

export default function SettingsPage() {
  const { ville } = useVilles();
  const { user } = useAuth();
  const { t, locale, setLocale } = useAppI18n();
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  // Lien direct depuis la page d'aide : /compte?onglet=security
  useEffect(() => {
    const onglet = new URLSearchParams(window.location.search).get("onglet");
    const connu = TABS.find((tab) => tab.id === onglet);
    if (connu) setActiveTab(connu.id);
  }, []);

  // Profile form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [governorate, setGovernorate] = useState("Tunis");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  // Status indicators
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">(
    "idle",
  );
  const [errorMessage, setErrorMessage] = useState("");

  // Security form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  // Notification preferences
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifPush, setNotifPush] = useState(true);
  const [notifSms, setNotifSms] = useState(false);
  const [notifNewOffer, setNotifNewOffer] = useState(true);
  const [notifBooking, setNotifBooking] = useState(true);
  const [notifMessage, setNotifMessage] = useState(true);

  // Preferences
  // La langue de l'écran fait foi ; le choix s'applique à l'enregistrement.
  const [language, setLanguage] = useState<string>(locale);
  useEffect(() => setLanguage(locale), [locale]);
  const [currency, setCurrency] = useState("TND");

  // ─── Fetch profile from API on mount ──────────────────────────────────
  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const u = await getProfile();
      setFirstName(u.first_name || "");
      setLastName(u.last_name || "");
      setEmail(u.email || "");
      setPhone(u.phone || "");
      // Load saved avatar
      if (u.avatar_url) {
        setAvatarPreview(u.avatar_url);
      }
      // Load profile fields
      if (u.address_summary) {
        setGovernorate(u.address_summary);
      }
    } catch (err) {
      // Fallback: use auth context data
      if (user) {
        setFirstName(user.first_name || "");
        setLastName(user.last_name || "");
        setEmail(user.email || "");
        setPhone(user.phone || "");
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchProfile();
    // Fetch notification preferences from backend
    // Le service rend `null` quand la lecture echoue : les valeurs par defaut
    // de l'ecran restent alors en place.
    void getNotificationPreferences().then((d) => {
      if (d) {
        setNotifEmail(d.email_enabled ?? true);
        setNotifPush(d.push_enabled ?? true);
        setNotifSms(d.sms_enabled ?? false);
        setNotifNewOffer(d.notify_new_offer ?? true);
        setNotifBooking(d.notify_offer_accepted ?? true);
        setNotifMessage(d.notify_new_message ?? true);
      }
    });
  }, [fetchProfile]);

  // ─── Save profile to API ──────────────────────────────────────────────
  const {
    handleSaveNotifications,
    pwStatus,
    pwError,
    handleChangePassword,
    pwSaving,
    handleSavePreferences,
    prefsSaving,
  } = useSettingsActions({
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
  });

  const Toggle = ({
    checked,
    onChange,
  }: {
    checked: boolean;
    onChange: (v: boolean) => void;
  }) => (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full relative transition-colors ${
        checked ? "bg-brand-600" : "bg-neutral-300"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform shadow ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );

  return (
    <div className="mx-auto max-w-4xl px-5 pb-10 pt-6 sm:px-6 lg:px-8">
      {/* Pas de titre ici : le bandeau bleu porte deja le titre d ecran, et
          le repeter en tete de page le disait trois fois de suite. */}
      <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
        {/* Sidebar Tabs */}
        <SettingsTabsNav
          setActiveTab={setActiveTab}
          activeTab={activeTab}
          t={t}
        />

        {/* Content */}
        <div className="flex-1">
          {/* Un enregistrement refusé doit se voir : sans ce bandeau, le
              bouton revenait à son état de repos sans rien dire. */}
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 bg-error-50 rounded-tile p-3 text-sm text-error-700"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
          {activeTab === "profile" && (
            <div className="bg-surface rounded-card shadow-card p-6 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900">
                  {t.ecrans.compte.infosPersonnelles}
                </h2>
                <Link
                  href={`/profile/${user?.id || ""}`}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-xl text-sm font-semibold hover:bg-brand-700 transition-colors shadow-sm"
                >
                  <Pencil className="w-4 h-4" />
                  {t.settings.editProfile}
                </Link>
              </div>

              {/* C5.9 — l'entree du carnet d'adresses. Sans elle, la page
                  /compte/adresses existerait sans etre atteignable : le carnet
                  se remplit depuis ici, et se CONSOMME dans le formulaire de
                  publication. */}
              <Link
                href="/compte/adresses"
                data-testid="compte-lien-adresses"
                className="flex items-center gap-3 rounded-xl border border-neutral-200 p-4 hover:border-brand-600/40 transition-colors"
              >
                <MapPin className="w-5 h-5 text-brand-600 flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-neutral-900">
                    {t.addressBook.title}
                  </p>
                  <p className="text-sm text-neutral-500">
                    {t.addressBook.subtitle}
                  </p>
                </div>
              </Link>

              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
                  <span className="ms-2 text-neutral-500">
                    {t.profile.loadingProfile}
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {/* Avatar + Name */}
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-xl overflow-hidden">
                      {avatarPreview ? (
                        <Image
                          src={getMediaUrl(avatarPreview)}
                          alt="Avatar"
                          width={64}
                          height={64}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        firstName?.[0]?.toUpperCase() || "U"
                      )}
                    </div>
                    <div>
                      <p className="text-[17px] font-extrabold tracking-heading text-ink-900">
                        {firstName} {lastName}
                      </p>
                      <p className="text-sm text-neutral-500">{email}</p>
                    </div>
                  </div>

                  {/* Info Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-line">
                    <div>
                      <p className="text-xs text-neutral-400 uppercase tracking-wider mb-1">
                        {t.settings.phone}
                      </p>
                      <p className="text-sm text-neutral-800">
                        {phone ? (
                          <bdi dir="ltr">{phone}</bdi>
                        ) : (
                          t.ecrans.commun.nonRenseigne
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-neutral-400 uppercase tracking-wider mb-1">
                        {t.ecrans.compte.gouvernorat}
                      </p>
                      <p className="text-sm text-neutral-800">
                        {ville(governorate) || t.ecrans.commun.nonRenseigne}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-neutral-400 mt-4">
                    {t.ecrans.compte.aideModification}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Notifications Tab */}
          <SettingsNotificationsTab
            activeTab={activeTab}
            Toggle={Toggle}
            notifEmail={notifEmail}
            setNotifEmail={setNotifEmail}
            notifPush={notifPush}
            setNotifPush={setNotifPush}
            notifSms={notifSms}
            setNotifSms={setNotifSms}
            notifNewOffer={notifNewOffer}
            setNotifNewOffer={setNotifNewOffer}
            notifBooking={notifBooking}
            setNotifBooking={setNotifBooking}
            notifMessage={notifMessage}
            setNotifMessage={setNotifMessage}
            handleSaveNotifications={handleSaveNotifications}
            saveStatus={saveStatus}
          />

          {/* Security Tab */}
          <SettingsSecurityTab
            activeTab={activeTab}
            showPasswords={showPasswords}
            currentPassword={currentPassword}
            setCurrentPassword={setCurrentPassword}
            setShowPasswords={setShowPasswords}
            newPassword={newPassword}
            setNewPassword={setNewPassword}
            confirmPassword={confirmPassword}
            setConfirmPassword={setConfirmPassword}
            pwStatus={pwStatus}
            pwError={pwError}
            handleChangePassword={handleChangePassword}
            pwSaving={pwSaving}
          />
          {activeTab === "security" && (
            <div className="mt-4">
              <DeleteAccountCard />
            </div>
          )}

          {/* Preferences Tab */}
          <SettingsPreferencesTab
            activeTab={activeTab}
            language={language}
            setLanguage={setLanguage}
            currency={currency}
            setCurrency={setCurrency}
            handleSavePreferences={handleSavePreferences}
            prefsSaving={prefsSaving}
            saveStatus={saveStatus}
          />
        </div>
      </div>
    </div>
  );
}
