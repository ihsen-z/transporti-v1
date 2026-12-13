"use client";

import { useState } from "react";

import DataTable from "@/components/admin/DataTable";

import { useAdminDisputes } from "@/hooks/useAdminData";
import {
  type BackendDispute,
  type DisputeResolutionOutcome,
} from "@/lib/services/admin";
import { AlertTriangle, Loader2, AlertCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/useAppI18n";
import { usePlatformConfig } from "@/hooks/usePlatformConfig";
import { type FilterTab } from "./disputeTypes";
import { useDisputeActions } from "./useDisputeActions";
import { useDisputeColumns } from "./useDisputeColumns";
import DisputesFilterBar from "./DisputesFilterBar";
import DisputesStatsBar from "./DisputesStatsBar";
import DisputeDetailDrawer from "./DisputeDetailDrawer";
import DisputeResolveModal from "./DisputeResolveModal";
import DisputeRejectModal from "./DisputeRejectModal";

export default function AdminDisputesPage() {
  const { data: disputes, loading, error, refetch } = useAdminDisputes();
  const { t } = useI18n();
  // Sans paiement en ligne il n'existe pas de séquestre : rembourser, verser
  // ou partager échouerait côté serveur. Le litige ne porte pas le mode de
  // paiement de sa mission ; on s'appuie donc sur le réglage global.
  const { online_payment_enabled } = usePlatformConfig();
  const [filter, setFilter] = useState<FilterTab>("ALL");
  const [selectedDispute, setSelectedDispute] = useState<BackendDispute | null>(
    null,
  );
  const [actionLoading, setActionLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [resolveNotes, setResolveNotes] = useState("");
  // L1 — structured financial outcome + (for SPLIT) the client's refunded share.
  const [resolveOutcome, setResolveOutcome] =
    useState<DisputeResolutionOutcome>("NONE");
  const [refundAmount, setRefundAmount] = useState("");
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);

  const filterTabs: { value: FilterTab; label: string }[] = [
    { value: "ALL", label: "Tous" },
    { value: "OPEN", label: "Ouverts" },
    { value: "INVESTIGATING", label: "Investigation" },
    { value: "RESOLVED", label: "Résolus" },
  ];

  const statusFiltered =
    filter === "ALL" ? disputes : disputes.filter((d) => d.status === filter);

  const filtered = searchQuery.trim()
    ? statusFiltered.filter((d) => {
        const q = searchQuery.toLowerCase();
        return (
          String(d.id).includes(q) ||
          (d.reason || "").toLowerCase().includes(q) ||
          (d.opened_by_name || "").toLowerCase().includes(q) ||
          (d.resolved_by_name || "").toLowerCase().includes(q) ||
          (d.description || "").toLowerCase().includes(q)
        );
      })
    : statusFiltered;

  const openCount = disputes.filter((d) => d.status === "OPEN").length;
  const investigatingCount = disputes.filter(
    (d) => d.status === "INVESTIGATING",
  ).length;

  // ─── Actions ───────────────────────────────────────────────

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const {
    handleInvestigate,
    handleResolve,
    handleReject,
    confirmResolve,
    confirmReject,
  } = useDisputeActions({
    setActionLoading,
    showFeedback,
    refetch,
    setSelectedDispute,
    setPendingActionId,
    setResolveNotes,
    setResolveOutcome,
    setRefundAmount,
    setShowResolveModal,
    pendingActionId,
    resolveNotes,
    refundAmount,
    resolveOutcome,
    setShowRejectModal,
  });

  // ─── Columns ──────────────────────────────────────────────

  const columns = useDisputeColumns({
    setSelectedDispute,
    handleInvestigate,
    actionLoading,
    handleResolve,
    handleReject,
  });

  // ─── Loading / Error States ───────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Chargement des litiges...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3 text-center">
          <AlertCircle className="w-8 h-8 text-error-500" />
          <p className="text-sm text-error-600">Erreur: {error.message}</p>
          <button
            onClick={refetch}
            className="px-4 py-2 bg-brand-600 text-white rounded-lg text-sm hover:bg-brand-700"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  // ─── Render ───────────────────────────────────────────────

  return (
    <div className="flex flex-col gap-6">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl p-4 text-sm font-medium ${
            feedback.type === "success"
              ? "bg-green-50 text-green-800 border border-green-200 dark:bg-green-900/20 dark:text-green-300 dark:border-green-800"
              : "bg-error-50 text-error-700 border border-error-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[21px] font-extrabold tracking-heading text-ink-900 dark:text-white">
            {t.disputes.title}
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400">
            {t.disputes.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {openCount > 0 && (
            <div className="flex items-center gap-2 bg-error-50 dark:bg-red-900/20 border border-error-200 dark:border-red-800 px-4 py-2 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-error-600" />
              <span className="text-sm font-medium text-error-700 dark:text-red-300">
                {openCount} litige{openCount > 1 ? "s" : ""} ouvert
                {openCount > 1 ? "s" : ""}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <DisputesFilterBar
        filterTabs={filterTabs}
        filter={filter}
        disputes={disputes}
        setFilter={setFilter}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      {/* Stats Bar */}
      <DisputesStatsBar
        filtered={filtered}
        openCount={openCount}
        investigatingCount={investigatingCount}
      />

      {/* Table */}
      <DataTable
        columns={columns}
        data={filtered}
        emptyMessage="Aucun litige trouvé pour ce filtre"
      />

      {/* Detail Drawer */}
      <DisputeDetailDrawer
        selectedDispute={selectedDispute}
        setSelectedDispute={setSelectedDispute}
        handleInvestigate={handleInvestigate}
        actionLoading={actionLoading}
        handleResolve={handleResolve}
        handleReject={handleReject}
      />

      {/* Resolve Modal */}
      <DisputeResolveModal
        showResolveModal={showResolveModal}
        pendingActionId={pendingActionId}
        resolveNotes={resolveNotes}
        setResolveNotes={setResolveNotes}
        resolveOutcome={resolveOutcome}
        setResolveOutcome={setResolveOutcome}
        online_payment_enabled={online_payment_enabled}
        refundAmount={refundAmount}
        setRefundAmount={setRefundAmount}
        setShowResolveModal={setShowResolveModal}
        confirmResolve={confirmResolve}
        actionLoading={actionLoading}
      />

      {/* Reject Modal */}
      <DisputeRejectModal
        showRejectModal={showRejectModal}
        pendingActionId={pendingActionId}
        resolveNotes={resolveNotes}
        setResolveNotes={setResolveNotes}
        setShowRejectModal={setShowRejectModal}
        confirmReject={confirmReject}
        actionLoading={actionLoading}
      />
    </div>
  );
}
