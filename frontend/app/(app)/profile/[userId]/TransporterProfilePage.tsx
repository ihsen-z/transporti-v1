"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getErrorMessage } from "@/lib/api/client";

import { getTransporterProfile, getUserReviews } from "@/lib/services/profiles";
import { useAuth } from "@/hooks/useAuth";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { useCanalClassiqueOuvert } from "@/hooks/usePlatformConfig";

import ImageCropper from "@/components/ImageCropper";

import { Loader2 } from "lucide-react";
import Link from "next/link";

import type { ReviewData } from "@/components/reviews/ReviewCard";

import { TrustBadge } from "./TrustBadge";
import {
  type SaveMessage,
  type TransporterData,
} from "./transporterProfileTypes";
import { useTransporterFavorite } from "./useTransporterFavorite";
import { useTransporterProfileEdit } from "./useTransporterProfileEdit";
import { buildTrustBadges } from "./trustBadges";
import TransporterProfileToolbar from "./TransporterProfileToolbar";
import TransporterHeroCard from "./TransporterHeroCard";
import TransporterBioCard from "./TransporterBioCard";
import TransporterReviewsCard from "./TransporterReviewsCard";
import ProfileCompletenessCard from "./ProfileCompletenessCard";
import TransporterStatsCard from "./TransporterStatsCard";
import TransporterVehicleCard from "./TransporterVehicleCard";

/* -------------------------------------------------------------------------- */
/*  Transporter Profile Page — extracted from page.tsx (god-file split)      */
/* -------------------------------------------------------------------------- */

export default function TransporterProfilePage({
  userId,
}: {
  userId: string | null;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { t: t_i18n } = useAppI18n();
  const canalClassique = useCanalClassiqueOuvert();

  const [transporter, setTransporter] = useState<TransporterData | null>(null);
  const [reviews, setReviews] = useState<ReviewData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit mode
  const isOwner = user?.id !== undefined && userId === String(user.id);
  // C5.3 — favori. Reserve au CLIENT : les endpoints portent
  // RequireRole('CLIENT') et repondraient 403 a un transporteur.
  const estClient = user?.role?.toUpperCase() === "CLIENT";
  const [saveMsg, setSaveMsg] = useState<SaveMessage>(null);
  const { estFavori, favoriEnCours, basculerFavori } = useTransporterFavorite({
    userId,
    estClient,
    isOwner,
    t_i18n,
    setSaveMsg,
  });
  const {
    editing,
    saving,
    editFirstName,
    setEditFirstName,
    editLastName,
    setEditLastName,
    editPhone,
    setEditPhone,
    editBio,
    setEditBio,
    editVehicleType,
    setEditVehicleType,
    editCapacity,
    setEditCapacity,
    editAreas,
    setEditAreas,
    editSpecs,
    setEditSpecs,
    newSpec,
    setNewSpec,
    formErrors,
    setFormErrors,
    avatarInputRef,
    avatarCropSrc,
    setAvatarCropSrc,
    editAvatarUrl,
    avatarUploading,
    vehicleInputRef,
    vehicleCropSrc,
    setVehicleCropSrc,
    editVehiclePhotos,
    startEditing,
    cancelEditing,
    handleAvatarFileSelect,
    handleAvatarCropped,
    handleVehicleFileSelect,
    handleVehicleCropped,
    handleSave,
  } = useTransporterProfileEdit({
    transporter,
    setTransporter,
    setSaveMsg,
    t_i18n,
  });

  useEffect(() => {
    if (userId) fetchProfile();
  }, [userId]);

  const fetchProfile = async () => {
    // Le segment d URL peut manquer. L appel en ligne fabriquait alors
    // /api/transporter/profile/null/ et attendait le serveur pour l apprendre.
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      // Les avis ne conditionnent pas le profil : le service rend une liste
      // vide s'ils echouent, au lieu de faire tomber tout l'ecran.
      const [profileData, reviewsData] = await Promise.all([
        getTransporterProfile<TransporterData>(userId),
        getUserReviews(userId),
      ]);
      setTransporter(profileData);
      setReviews(reviewsData);
    } catch (e: unknown) {
      console.error("Error fetching profile:", e);
      setError(getErrorMessage(e) || t_i18n.profile.profileNotFound);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className=" flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-brand-600 animate-spin mx-auto mb-3" />
          <p className="text-neutral-500">{t_i18n.profile.loadingProfile}</p>
        </div>
      </div>
    );
  }

  if (error || !transporter) {
    return (
      <div className=" flex items-center justify-center">
        <div className="text-center">
          <p className="text-error-500 mb-4">
            {error || t_i18n.profile.profileNotFound}
          </p>
          {/* Canal classique fermé : retour à la liste des missions. */}
          <Link
            href={canalClassique ? "/demandes" : "/jobs"}
            className="text-brand-600 hover:underline text-sm font-medium"
          >
            ← {t_i18n.profile.backToMissions}
          </Link>
        </div>
      </div>
    );
  }

  const t = transporter;
  const fullName = `${t.first_name} ${t.last_name}`;
  const initials = `${t.first_name.charAt(0)}${t.last_name.charAt(0)}`;

  // Only show revealed reviews with actual ratings
  const visibleReviews = reviews.filter(
    (r) => r.is_revealed && r.rating !== null,
  );

  // Insurance check
  const isInsured =
    t.insurance_valid_until && new Date(t.insurance_valid_until) > new Date();

  const trustBadges = buildTrustBadges(t, t_i18n);

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto">
      {/* Save message toast — inline (DES-T2) */}
      {saveMsg && (
        <div
          className={`mb-4 px-5 py-3 rounded-xl text-sm font-semibold border ${
            saveMsg.type === "ok"
              ? "bg-green-50 text-green-700 border-accent-200"
              : "bg-error-50 text-error-700 border-error-200"
          }`}
        >
          {saveMsg.text}
        </div>
      )}

      {/* Back + Edit buttons */}
      <TransporterProfileToolbar
        router={router}
        t_i18n={t_i18n}
        isOwner={isOwner}
        estClient={estClient}
        basculerFavori={basculerFavori}
        favoriEnCours={favoriEnCours}
        estFavori={estFavori}
        editing={editing}
        startEditing={startEditing}
        cancelEditing={cancelEditing}
        handleSave={handleSave}
        saving={saving}
      />

      {/* ====== MAIN 2-COLUMN LAYOUT ====== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─────────── LEFT COLUMN (2/3) ─────────── */}
        <div className="lg:col-span-2 flex flex-col gap-5">
          {/* ── HERO CARD ── */}
          <TransporterHeroCard
            t={t}
            t_i18n={t_i18n}
            editing={editing}
            avatarInputRef={avatarInputRef}
            editAvatarUrl={editAvatarUrl}
            fullName={fullName}
            initials={initials}
            avatarUploading={avatarUploading}
            handleAvatarFileSelect={handleAvatarFileSelect}
            editFirstName={editFirstName}
            setEditFirstName={setEditFirstName}
            setFormErrors={setFormErrors}
            formErrors={formErrors}
            editLastName={editLastName}
            setEditLastName={setEditLastName}
            editPhone={editPhone}
            setEditPhone={setEditPhone}
            editAreas={editAreas}
            setEditAreas={setEditAreas}
            editSpecs={editSpecs}
            setEditSpecs={setEditSpecs}
            newSpec={newSpec}
            setNewSpec={setNewSpec}
          />

          {/* ── TRUST BADGES ROW ── */}
          {trustBadges.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {trustBadges.slice(0, 4).map((badge, idx) => (
                <TrustBadge key={idx} {...badge} />
              ))}
            </div>
          )}

          {/* ── BIO / À PROPOS (UX-T5) ── */}
          <TransporterBioCard
            t_i18n={t_i18n}
            editing={editing}
            editBio={editBio}
            setEditBio={setEditBio}
            t={t}
          />

          {/* ── REVIEWS / AVIS CLIENTS ── */}
          <TransporterReviewsCard
            t_i18n={t_i18n}
            visibleReviews={visibleReviews}
          />
        </div>

        {/* ─────────── RIGHT COLUMN (1/3) ─────────── */}
        <div className="lg:col-span-1 flex flex-col gap-5">
          {/* ── COMPLÉTUDE PROFIL (owner only, UX-T4) ── */}
          <ProfileCompletenessCard
            isOwner={isOwner}
            t_i18n={t_i18n}
            t={t}
            visibleReviews={visibleReviews}
          />

          {/* ── STATISTIQUES CARD ── */}
          <TransporterStatsCard t_i18n={t_i18n} t={t} />

          {/* ── VÉHICULE CARD ── */}
          <TransporterVehicleCard
            t_i18n={t_i18n}
            editing={editing}
            editVehiclePhotos={editVehiclePhotos}
            t={t}
            vehicleInputRef={vehicleInputRef}
            handleVehicleFileSelect={handleVehicleFileSelect}
            editVehicleType={editVehicleType}
            setEditVehicleType={setEditVehicleType}
            editCapacity={editCapacity}
            setEditCapacity={setEditCapacity}
            isInsured={isInsured}
          />
        </div>
      </div>

      {/* ── IMAGE CROPPER MODALS ── */}
      {avatarCropSrc && (
        <ImageCropper
          imageSrc={avatarCropSrc}
          aspect={1}
          cropShape="round"
          title={t_i18n.profile.cropProfilePhoto}
          onCrop={handleAvatarCropped}
          onCancel={() => setAvatarCropSrc(null)}
        />
      )}
      {vehicleCropSrc && (
        <ImageCropper
          imageSrc={vehicleCropSrc}
          aspect={16 / 9}
          cropShape="rect"
          title={t_i18n.profile.cropVehiclePhoto}
          onCrop={handleVehicleCropped}
          onCancel={() => setVehicleCropSrc(null)}
        />
      )}
    </div>
  );
}
