"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/Toast";

import DocumentReviewDrawer from "@/components/admin/DocumentReviewDrawer";

import { useAdminVerifications, useAdminProfiles } from "@/hooks/useAdminData";

import { Clock } from "lucide-react";
import {
  type MainView,
  type ProfileFilterTab,
  type VerifFilterTab,
} from "./verificationTypes";
import { useVerificationActions } from "./useVerificationActions";
import { useVerifColumns } from "./useVerifColumns";
import { useProfileColumns } from "./useProfileColumns";
import VerificationsViewToggle from "./VerificationsViewToggle";
import VerificationsProfilesView from "./VerificationsProfilesView";
import VerificationsRequestsView from "./VerificationsRequestsView";
import VerificationRejectModal from "./VerificationRejectModal";

export default function AdminVerificationsPage() {
  const [mainView, setMainView] = useState<MainView>("profiles");
  const [verifFilter, setVerifFilter] = useState<VerifFilterTab>("ALL");
  const [profileFilter, setProfileFilter] = useState<ProfileFilterTab>("ALL");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [drawerProfileId, setDrawerProfileId] = useState<number | null>(null);
  const { showToast } = useToast();

  // Data hooks
  const {
    data: allVerifications,
    loading: verifLoading,
    error: verifError,
    refetch: refetchVerifications,
  } = useAdminVerifications();

  const {
    data: allProfiles,
    loading: profileLoading,
    error: profileError,
    refetch: refetchProfiles,
  } = useAdminProfiles();

  // ── Verification request handlers ──
  const { handleApprove, handleReject, confirmReject } = useVerificationActions(
    {
      setActionLoading,
      refetchVerifications,
      showToast,
      setSelectedId,
      setShowRejectModal,
      selectedId,
      rejectReason,
      setRejectReason,
    },
  );

  // ── Requests filters ──
  const verifFilterTabs: { value: VerifFilterTab; label: string }[] = [
    { value: "ALL", label: "Toutes" },
    { value: "PENDING_REVIEW", label: "En attente" },
    { value: "APPROVED", label: "Approuvées" },
    { value: "REJECTED", label: "Rejetées" },
  ];

  const filteredVerifications =
    verifFilter === "ALL"
      ? allVerifications
      : allVerifications.filter((v) => v.status === verifFilter);

  const pendingCount = allVerifications.filter(
    (v) => v.status === "PENDING_REVIEW",
  ).length;

  // ── Profile filters ──
  const profileFilterTabs: { value: ProfileFilterTab; label: string }[] = [
    { value: "ALL", label: "Tous" },
    { value: "UNVERIFIED", label: "Non vérifiés" },
    { value: "PENDING", label: "En attente" },
    { value: "PARTIALLY_REVIEWED", label: "En cours" },
    { value: "VERIFIED", label: "Vérifiés" },
    { value: "REJECTED", label: "Rejetés" },
  ];

  const filteredProfiles =
    profileFilter === "ALL"
      ? allProfiles
      : allProfiles.filter((p) => p.verificationStatus === profileFilter);

  const profilesWithDocs = allProfiles.filter((p) => p.documentCount > 0);
  const profilesNeedingReview = allProfiles.filter((p) => p.pendingCount > 0);

  // ── Columns: Verification Requests ──
  const verifColumns = useVerifColumns({
    setDrawerProfileId,
    handleApprove,
    actionLoading,
    handleReject,
  });

  // ── Columns: Profiles ──
  const profileColumns = useProfileColumns({ setDrawerProfileId });

  const loading = mainView === "requests" ? verifLoading : profileLoading;
  const error = mainView === "requests" ? verifError : profileError;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[21px] font-extrabold tracking-heading text-ink-900 dark:text-white">
            Vérifications
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400">
            Gestion des profils et documents transporteurs
          </p>
        </div>
        <div className="flex items-center gap-3">
          {profilesNeedingReview.length > 0 && (
            <div className="flex items-center gap-2 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 px-4 py-2 rounded-lg">
              <Clock className="w-4 h-4 text-orange-600" />
              <span className="text-sm font-medium text-orange-800 dark:text-orange-300">
                {profilesNeedingReview.length} profil
                {profilesNeedingReview.length > 1 ? "s" : ""} à vérifier
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main View Toggle */}
      <VerificationsViewToggle
        setMainView={setMainView}
        mainView={mainView}
        allProfiles={allProfiles}
        allVerifications={allVerifications}
        pendingCount={pendingCount}
      />

      {/* Loading */}
      {loading && (
        <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-12 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto mb-4" />
          <p className="text-neutral-500 dark:text-neutral-400">
            Chargement...
          </p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-error-50 dark:bg-red-900/20 border border-error-200 dark:border-red-800 rounded-xl p-4 text-error-700 dark:text-red-300 text-sm">
          Erreur de chargement: {error?.message}
        </div>
      )}

      {/* ─── PROFILES VIEW ─── */}
      <VerificationsProfilesView
        loading={loading}
        mainView={mainView}
        profileFilterTabs={profileFilterTabs}
        profileFilter={profileFilter}
        allProfiles={allProfiles}
        setProfileFilter={setProfileFilter}
        filteredProfiles={filteredProfiles}
        profilesWithDocs={profilesWithDocs}
        profilesNeedingReview={profilesNeedingReview}
        profileColumns={profileColumns}
      />

      {/* ─── REQUESTS VIEW ─── */}
      <VerificationsRequestsView
        loading={loading}
        mainView={mainView}
        verifFilterTabs={verifFilterTabs}
        verifFilter={verifFilter}
        allVerifications={allVerifications}
        setVerifFilter={setVerifFilter}
        filteredVerifications={filteredVerifications}
        pendingCount={pendingCount}
        verifColumns={verifColumns}
      />

      {/* Reject Modal */}
      <VerificationRejectModal
        showRejectModal={showRejectModal}
        rejectReason={rejectReason}
        setRejectReason={setRejectReason}
        setShowRejectModal={setShowRejectModal}
        confirmReject={confirmReject}
        actionLoading={actionLoading}
      />

      {/* Document Review Drawer */}
      {drawerProfileId !== null && (
        <DocumentReviewDrawer
          profileId={drawerProfileId}
          onClose={() => setDrawerProfileId(null)}
          onStatusChanged={() => {
            refetchVerifications();
            refetchProfiles();
          }}
        />
      )}
    </div>
  );
}
