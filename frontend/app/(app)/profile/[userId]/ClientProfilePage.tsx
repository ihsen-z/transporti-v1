"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getErrorMessage } from "@/lib/api/client";
import {
  getClientProfile,
  getUserReviews,
  type Avis as ReviewData,
} from "@/lib/services/profiles";
import { useAuth } from "@/hooks/useAuth";
import { useCanalClassiqueOuvert } from "@/hooks/usePlatformConfig";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

import ImageCropper from "@/components/ImageCropper";

import { formatDate } from "@/lib/format";
import { Loader2 } from "lucide-react";
import Link from "next/link";

import type { ClientData } from "./clientProfileTypes";
import { useClientProfileEdit } from "./useClientProfileEdit";
import ClientProfileToolbar from "./ClientProfileToolbar";
import ClientHeroCard from "./ClientHeroCard";
import ClientBioCard from "./ClientBioCard";
import ClientActivityCard from "./ClientActivityCard";
import ClientReviewsCard from "./ClientReviewsCard";
import ClientQuickStats from "./ClientQuickStats";
import ClientMemberCard from "./ClientMemberCard";
import ClientTrustScoreCard from "./ClientTrustScoreCard";
import ClientCompletenessCard from "./ClientCompletenessCard";
import ClientQuickActions from "./ClientQuickActions";

/* -------------------------------------------------------------------------- */
/*  Client Profile Component                                                   */
/* -------------------------------------------------------------------------- */

export default function ClientProfilePage({ userId }: { userId: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const { t: tI18n } = useAppI18n();
  // Canal classique fermé : l'action rapide cherche un trajet retour.
  const canalClassique = useCanalClassiqueOuvert();

  const [client, setClient] = useState<ClientData | null>(null);
  const [reviews, setReviews] = useState<ReviewData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit mode
  const isOwner = user?.id !== undefined && userId === String(user.id);
  const {
    editing,
    saving,
    saveMsg,
    editFirstName,
    setEditFirstName,
    editLastName,
    setEditLastName,
    editPhone,
    setEditPhone,
    editBio,
    setEditBio,
    editAddress,
    setEditAddress,
    formErrors,
    avatarInputRef,
    avatarCropSrc,
    setAvatarCropSrc,
    editAvatarUrl,
    avatarUploading,
    startEditing,
    cancelEditing,
    handleAvatarFileSelect,
    handleAvatarCropped,
    handleSave,
  } = useClientProfileEdit({ client, setClient });

  /* --- Data Fetching --- */
  const fetchProfile = async () => {
    // Le segment d URL peut manquer : ne pas appeler /api/client/profile/null/.
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const [data, reviewsData] = await Promise.all([
        getClientProfile<ClientData>(userId),
        getUserReviews(userId),
      ]);
      setClient(data);
      setReviews(reviewsData);
    } catch (e: unknown) {
      console.error("Error fetching client profile:", e);
      setError(getErrorMessage(e) || tI18n.profile.profileNotFound);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) fetchProfile();
  }, [userId]);

  /* --- Loading / Error --- */
  if (loading) {
    return (
      <div className=" flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-warning-600 animate-spin mx-auto mb-3" />
          <p className="text-neutral-500">{tI18n.profile.loadingProfile}</p>
        </div>
      </div>
    );
  }

  if (error || !client) {
    return (
      <div className=" flex items-center justify-center">
        <div className="text-center">
          <p className="text-error-500 mb-4">
            {error || tI18n.profile.profileNotFound}
          </p>
          <Link
            href="/dashboard"
            className="text-brand-600 hover:underline text-sm font-medium"
          >
            {tI18n.ecrans.profilClient.retourTableau}
          </Link>
        </div>
      </div>
    );
  }

  const c = client;
  const fullName = `${c.first_name} ${c.last_name}`;
  const initials =
    `${c.first_name.charAt(0)}${c.last_name.charAt(0)}`.toUpperCase();
  const avatarSrc = editing ? editAvatarUrl : c.avatar_url;

  const joinDate = (() => {
    try {
      return formatDate(c.joined_at, undefined, {
        month: "long",
        year: "numeric",
      });
    } catch {
      return "";
    }
  })();

  /* --- RENDER --- */
  return (
    <div className=" p-4 lg:p-8 max-w-6xl mx-auto">
      {/* Avatar Cropper Modal */}
      {avatarCropSrc && (
        <ImageCropper
          imageSrc={avatarCropSrc}
          onCrop={handleAvatarCropped}
          onCancel={() => setAvatarCropSrc(null)}
          aspect={1}
          cropShape="round"
        />
      )}

      {/* Hidden File Input */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAvatarFileSelect}
      />

      {/* Top Bar */}
      <ClientProfileToolbar
        router={router}
        isOwner={isOwner}
        editing={editing}
        startEditing={startEditing}
        cancelEditing={cancelEditing}
        handleSave={handleSave}
        saving={saving}
      />

      {/* Save message toast */}
      {saveMsg && (
        <div
          className={`mb-4 px-4 py-3 rounded-xl text-sm font-medium ${
            saveMsg.type === "ok"
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-error-50 text-error-700 border border-error-200"
          }`}
        >
          {saveMsg.text}
        </div>
      )}

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ===== LEFT COLUMN — Hero Card ===== */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Hero Card — bleu de marque (l orange est réservé aux alertes) */}
          <ClientHeroCard
            avatarSrc={avatarSrc}
            fullName={fullName}
            initials={initials}
            editing={editing}
            avatarInputRef={avatarInputRef}
            avatarUploading={avatarUploading}
            editFirstName={editFirstName}
            setEditFirstName={setEditFirstName}
            editLastName={editLastName}
            setEditLastName={setEditLastName}
            c={c}
            editPhone={editPhone}
            setEditPhone={setEditPhone}
            formErrors={formErrors}
            joinDate={joinDate}
          />

          {/* Bio Section */}
          <ClientBioCard
            editing={editing}
            editBio={editBio}
            setEditBio={setEditBio}
            editAddress={editAddress}
            setEditAddress={setEditAddress}
            c={c}
          />

          {/* Activity Summary */}
          <ClientActivityCard c={c} />

          {/* Reviews Section */}
          <ClientReviewsCard c={c} reviews={reviews} />
        </div>

        {/* ===== RIGHT COLUMN — Stats ===== */}
        <div className="flex flex-col gap-6">
          {/* Quick Stats */}
          <ClientQuickStats c={c} />

          {/* Member Card */}
          <ClientMemberCard joinDate={joinDate} c={c} />

          {/* Trust Score Badge (visible by both owner and visitors) */}
          <ClientTrustScoreCard c={c} />

          {/* Profile Completeness (owner only, hidden at 100%) */}
          <ClientCompletenessCard isOwner={isOwner} editing={editing} c={c} />

          {/* Quick Actions for Owner */}
          <ClientQuickActions
            isOwner={isOwner}
            editing={editing}
            canalClassique={canalClassique}
            tI18n={tI18n}
          />
        </div>
      </div>
    </div>
  );
}
