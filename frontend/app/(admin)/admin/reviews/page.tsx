"use client";

import { useId, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useToast } from "@/components/ui/Toast";
import DataTable from "@/components/admin/DataTable";
import StatusBadge from "@/components/admin/StatusBadge";
import { formatTimeAgoShort } from "@/lib/format";
import { useAdminReviews } from "@/hooks/useAdminData";
import {
  toggleReviewVisibility,
  warnUser,
  type BackendReview,
  type BackendReviewAbuseLog,
} from "@/lib/services/admin";
import {
  Star,
  Flag,
  Eye,
  EyeOff,
  AlertTriangle,
  User,
  MessageSquare,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/useAppI18n";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */

const severityColors: Record<string, string> = {
  LOW: "bg-neutral-100 text-neutral-600",
  MEDIUM: "bg-orange-100 text-orange-700",
  HIGH: "bg-error-100 text-error-700",
  CRITICAL: "bg-red-200 text-error-700 font-bold",
};

function StarDisplay({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((v) => (
        <Star
          key={v}
          className={`w-3.5 h-3.5 ${v <= rating ? "text-warning-400 fill-warning-400" : "text-neutral-200"}`}
        />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

type FilterTab = "ALL" | "VISIBLE" | "HIDDEN";

export default function AdminReviewsPage() {
  const [filter, setFilter] = useState<FilterTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedReview, setSelectedReview] = useState<BackendReview | null>(
    null,
  );
  const [actionLoading, setActionLoading] = useState(false);
  const { showToast } = useToast();
  const { t } = useI18n();
  // Identifiants des titres : ils nomment le tiroir et la fenêtre.
  const uid = useId();
  // Tiroir de détail : Échap, piège de focus et retour du focus partagés
  // avec `Modal`.
  const tiroirRef = useDialogA11y<HTMLDivElement>({
    open: selectedReview !== null,
    onClose: () => setSelectedReview(null),
  });

  const { data: allReviews, loading, error, refetch } = useAdminReviews();

  const filterTabs: { value: FilterTab; label: string }[] = [
    { value: "ALL", label: "Tous" },
    { value: "VISIBLE", label: "Visibles" },
    { value: "HIDDEN", label: "Masqués" },
  ];

  const statusFiltered =
    filter === "ALL"
      ? allReviews
      : filter === "VISIBLE"
        ? allReviews.filter((r) => !r.isHidden)
        : allReviews.filter((r) => r.isHidden);

  const filtered = searchQuery.trim()
    ? statusFiltered.filter((r) => {
        const q = searchQuery.toLowerCase();
        return (
          String(r.id).includes(q) ||
          (r.reviewerName || "").toLowerCase().includes(q) ||
          (r.targetName || "").toLowerCase().includes(q) ||
          (r.comment || "").toLowerCase().includes(q)
        );
      })
    : statusFiltered;

  const handleToggleVisibility = async (id: number) => {
    setActionLoading(true);
    try {
      await toggleReviewVisibility(id);
      refetch();
    } catch (err) {
      showToast(
        "error",
        `Erreur: ${err instanceof Error ? err.message : "Erreur inconnue"}`,
      );
    } finally {
      setActionLoading(false);
    }
  };

  // R1: Warn user state
  const [warnModalOpen, setWarnModalOpen] = useState(false);
  const [warnTarget, setWarnTarget] = useState<{
    email: string;
    userId?: number;
  } | null>(null);
  const [warnReason, setWarnReason] = useState("");
  const [warnLoading, setWarnLoading] = useState(false);

  const handleWarnUser = (reviewerEmail: string, userId?: number) => {
    setWarnTarget({ email: reviewerEmail, userId });
    setWarnReason("");
    setWarnModalOpen(true);
  };

  const confirmWarnUser = async () => {
    if (!warnTarget?.userId || !warnReason.trim()) return;
    setWarnLoading(true);
    try {
      const res = await warnUser(warnTarget.userId, warnReason);
      showToast("success", res.message);
      setWarnModalOpen(false);
    } catch (err) {
      showToast(
        "error",
        `Erreur: ${err instanceof Error ? err.message : "Erreur inconnue"}`,
      );
    } finally {
      setWarnLoading(false);
    }
  };

  const columns = [
    {
      key: "id",
      header: "ID",
      width: "w-16",
      render: (r: BackendReview) => (
        <span className="font-mono text-neutral-500">#{r.id}</span>
      ),
    },
    {
      key: "reviewer",
      header: "Auteur",
      render: (r: BackendReview) => (
        <div className="flex items-center gap-2">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center ${
              r.role === "CLIENT" ? "bg-brand-600/10" : "bg-blue-100"
            }`}
          >
            <User
              className={`w-4 h-4 ${r.role === "CLIENT" ? "text-brand-600" : "text-blue-700"}`}
            />
          </div>
          <div>
            <p className="text-sm font-medium text-neutral-900 dark:text-white">
              {r.reviewerName}
            </p>
            <p className="text-xs text-neutral-400">
              {r.role === "CLIENT" ? "Client" : "Transporteur"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "target",
      header: "Cible",
      render: (r: BackendReview) => (
        <span className="text-sm text-neutral-700">{r.targetName}</span>
      ),
    },
    {
      key: "rating",
      header: "Note",
      render: (r: BackendReview) => <StarDisplay rating={r.rating} />,
    },
    {
      key: "flagReason",
      header: "Signalement",
      render: (r: BackendReview) =>
        r.flagReason ? (
          <div className="flex items-center gap-1.5">
            <Flag className="w-3.5 h-3.5 text-error-500" />
            <span className="text-xs text-error-700 font-medium">
              {r.flagReason}
            </span>
          </div>
        ) : (
          <span className="text-xs text-neutral-400">—</span>
        ),
    },
    {
      key: "visibility",
      header: "Visibilité",
      render: (r: BackendReview) => (
        <StatusBadge
          status={r.isHidden ? "Masqué" : "Visible"}
          colorClass={
            r.isHidden
              ? "bg-neutral-100 text-neutral-600"
              : "bg-green-100 text-green-700"
          }
        />
      ),
    },
    {
      key: "createdAt",
      header: "Date",
      render: (r: BackendReview) => (
        <span className="text-sm text-neutral-500">
          {r.createdAt ? formatTimeAgoShort(r.createdAt) : "-"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (r: BackendReview) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedReview(r)}
            title="Voir détails"
            className="p-1.5 rounded-lg bg-neutral-100 text-neutral-600 hover:bg-neutral-200 transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleToggleVisibility(r.id)}
            disabled={actionLoading}
            title={r.isHidden ? "Rendre visible" : "Masquer"}
            className={`p-1.5 rounded-lg transition-colors disabled:opacity-50 ${
              r.isHidden
                ? "bg-green-100 text-green-600 hover:bg-green-200"
                : "bg-error-100 text-error-600 hover:bg-red-200"
            }`}
          >
            {r.isHidden ? (
              <Eye className="w-4 h-4" />
            ) : (
              <EyeOff className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={() => handleWarnUser(r.reviewerEmail)}
            title="Avertir l'utilisateur"
            className="p-1.5 rounded-lg bg-orange-100 text-orange-600 hover:bg-orange-200 transition-colors"
          >
            <AlertTriangle className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[21px] font-extrabold tracking-heading text-ink-900 dark:text-white">
            {t.reviews.title}
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400">
            {t.reviews.subtitle}
          </p>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-12 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto mb-4" />
          <p className="text-neutral-500 dark:text-neutral-400">
            Chargement des avis...
          </p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-error-50 border border-error-200 rounded-xl p-4 text-error-700 text-sm">
          Erreur de chargement: {error?.message}
        </div>
      )}

      {!loading && (
        <>
          {/* Filter Tabs + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex flex-wrap gap-2 flex-1">
              {filterTabs.map((tab) => {
                const isActive = filter === tab.value;
                const count =
                  tab.value === "ALL"
                    ? allReviews.length
                    : tab.value === "VISIBLE"
                      ? allReviews.filter((r) => !r.isHidden).length
                      : allReviews.filter((r) => r.isHidden).length;
                return (
                  <button
                    key={tab.value}
                    onClick={() => setFilter(tab.value)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      isActive
                        ? "bg-brand-600 text-white shadow-sm"
                        : "bg-surface dark:bg-[#1e293b] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-600"
                    }`}
                  >
                    {tab.label}
                    <span
                      className={`ms-2 px-1.5 py-0.5 rounded text-xs ${isActive ? "bg-white/20" : "bg-neutral-100 dark:bg-neutral-700"}`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            {/* Search */}
            <div className="relative">
              <MessageSquare className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un avis..."
                className="ps-9 pe-4 py-2 bg-white dark:bg-[#0f172a] border border-neutral-200 dark:border-neutral-600 rounded-lg text-sm text-neutral-900 dark:text-neutral-200 placeholder:text-neutral-400 focus:ring-2 focus:ring-brand-500 w-full sm:w-64"
              />
            </div>
          </div>

          {/* Stats Bar */}
          <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
            <div className="flex flex-wrap gap-6 text-sm">
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  Total:
                </span>
                <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
                  {allReviews.length}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  Visibles:
                </span>
                <span className="ms-2 font-semibold text-green-600">
                  {allReviews.filter((r) => !r.isHidden).length}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  Masqués:
                </span>
                <span className="ms-2 font-semibold text-error-600">
                  {allReviews.filter((r) => r.isHidden).length}
                </span>
              </div>
            </div>
          </div>

          {/* Table */}
          <DataTable
            columns={columns}
            data={filtered}
            emptyMessage="Aucun avis trouvé"
          />
        </>
      )}

      {/* Detail Drawer */}
      {selectedReview && (
        <div className="fixed inset-0 animate-overlay-in bg-black/40 z-50 flex justify-end">
          <div
            ref={tiroirRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${uid}-avis`}
            className="animate-slide-in-r bg-surface dark:bg-[#1e293b] w-full max-w-lg h-full overflow-y-auto shadow-2xl"
          >
            <div className="p-6 border-b border-line dark:border-neutral-700 flex items-center justify-between">
              <h2
                id={`${uid}-avis`}
                className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white"
              >
                Avis #{selectedReview.id}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                aria-label={t.common.close}
                className="text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 text-xl"
              >
                ×
              </button>
            </div>

            <div className="p-6 flex flex-col gap-6">
              {/* Rating */}
              <div className="flex items-center gap-3">
                <StarDisplay rating={selectedReview.rating} />
                <span className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white">
                  {selectedReview.rating}/5
                </span>
                <StatusBadge
                  status={selectedReview.isHidden ? "Masqué" : "Visible"}
                  colorClass={
                    selectedReview.isHidden
                      ? "bg-neutral-100 text-neutral-600"
                      : "bg-green-100 text-green-700"
                  }
                />
              </div>

              {/* Parties */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-neutral-50 dark:bg-[#0f172a] rounded-xl p-3">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                    Auteur
                  </p>
                  <p className="font-medium text-neutral-900 dark:text-white text-sm">
                    {selectedReview.reviewerName}
                  </p>
                  <p className="text-xs text-neutral-400">
                    {selectedReview.reviewerEmail}
                  </p>
                </div>
                <div className="bg-neutral-50 dark:bg-[#0f172a] rounded-xl p-3">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                    Cible
                  </p>
                  <p className="font-medium text-neutral-900 dark:text-white text-sm">
                    {selectedReview.targetName}
                  </p>
                  <p className="text-xs text-neutral-400">
                    Job #{selectedReview.jobId}
                  </p>
                </div>
              </div>

              {/* Comment */}
              <div>
                <p className="text-xs text-neutral-500 mb-2 flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" /> Commentaire
                </p>
                <p className="text-sm text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-[#0f172a] rounded-xl p-4 italic">
                  &ldquo;{selectedReview.comment}&rdquo;
                </p>
              </div>

              {/* Flag Reason */}
              {selectedReview.flagReason && (
                <div className="bg-error-50 border border-error-200 rounded-xl p-4 flex items-start gap-3">
                  <Flag className="w-5 h-5 text-error-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-red-900">
                      {selectedReview.flagReason}
                    </p>
                  </div>
                </div>
              )}

              {/* Abuse Logs */}
              {selectedReview.abuseLogs &&
                selectedReview.abuseLogs.length > 0 && (
                  <div>
                    <p className="text-xs text-neutral-500 mb-2">
                      Détections d&apos;abus
                    </p>
                    <div className="flex flex-col gap-2">
                      {selectedReview.abuseLogs.map(
                        (log: BackendReviewAbuseLog, idx: number) => (
                          <div
                            key={idx}
                            className="bg-surface dark:bg-[#1e293b] border border-line dark:border-neutral-700 rounded-xl p-3"
                          >
                            <div className="flex items-center gap-2 mb-1">
                              <StatusBadge
                                status={log.severity}
                                colorClass={
                                  severityColors[log.severity] ||
                                  severityColors.MEDIUM
                                }
                              />
                              <span className="text-xs font-mono text-neutral-500">
                                {log.detector}
                              </span>
                            </div>
                            <p className="text-sm text-neutral-600">
                              {log.reason}
                            </p>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-line">
                <button
                  onClick={() => {
                    handleToggleVisibility(selectedReview.id);
                    setSelectedReview(null);
                  }}
                  disabled={actionLoading}
                  className={`flex-1 py-2.5 rounded-xl font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 ${
                    selectedReview.isHidden
                      ? "bg-green-600 text-white hover:bg-green-700"
                      : "bg-error-600 text-white hover:bg-red-700"
                  }`}
                >
                  {selectedReview.isHidden ? (
                    <Eye className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4" />
                  )}
                  {selectedReview.isHidden
                    ? "Rendre visible"
                    : "Masquer l'avis"}
                </button>
                <button
                  onClick={() => {
                    handleWarnUser(selectedReview.reviewerEmail);
                    setSelectedReview(null);
                  }}
                  className="flex-1 bg-orange-500 text-on-bright py-2.5 rounded-xl font-medium hover:bg-orange-600 transition-colors flex items-center justify-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4" />
                  Avertir l&apos;auteur
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* R1: Warn User Modal */}
      {warnModalOpen && warnTarget && (
        <Modal
          open
          bare
          labelledBy={`${uid}-avertir`}
          onClose={() => setWarnModalOpen(false)}
          closeDisabled={warnLoading}
          size="md"
          layer="over"
          panelClassName="dark:bg-[#1e293b]"
        >
          <div className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h3
                  id={`${uid}-avertir`}
                  className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white"
                >
                  Avertir l&apos;utilisateur
                </h3>
                <p className="text-sm text-neutral-500">{warnTarget.email}</p>
              </div>
            </div>
            <textarea
              aria-labelledby={`${uid}-avertir`}
              value={warnReason}
              onChange={(e) => setWarnReason(e.target.value)}
              placeholder="Raison de l'avertissement (obligatoire)..."
              rows={3}
              className="w-full px-4 py-3 border border-neutral-200 dark:border-neutral-600 rounded-xl text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-orange-500 resize-none"
            />
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => setWarnModalOpen(false)}
                className="flex-1 px-4 py-2.5 bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-xl font-medium hover:bg-neutral-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={confirmWarnUser}
                disabled={!warnReason.trim() || warnLoading}
                className="flex-1 px-4 py-2.5 bg-orange-500 text-on-bright rounded-xl font-medium hover:bg-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {warnLoading ? "Envoi..." : "Envoyer l'avertissement"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
