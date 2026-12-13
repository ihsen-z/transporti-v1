"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";

import { ArrowUpDown, ArrowUp, ArrowDown, Download } from "lucide-react";
import DataTable from "@/components/admin/DataTable";
import Pagination from "@/components/admin/Pagination";

import { formatDate } from "@/lib/format";
import { type AdminJob } from "@/lib/services/types";

import { useI18n } from "@/lib/i18n/useAppI18n";
import type { SortDir, SortKey, StatusFilter } from "./adminJobsTypes";
import { useAdminJobsList } from "./useAdminJobsList";
import { useAdminJobActions } from "./useAdminJobActions";
import { useJobColumns } from "./useJobColumns";
import JobsControlsBar from "./JobsControlsBar";
import JobsStatsBar from "./JobsStatsBar";
import JobCancelModal from "./JobCancelModal";
import JobForceStatusModal from "./JobForceStatusModal";

// Status tabs and options are now generated inside the component using translations

export default function AdminJobsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const PAGE_SIZE = 25;
  const { t } = useI18n();

  // Server-side paginated fetch
  const { fetchJobs, allJobs, loading, error } = useAdminJobsList({
    page,
    PAGE_SIZE,
    filter,
    searchQuery,
    setTotalPages,
    setTotalCount,
  });

  const refetch = fetchJobs;

  // Reset page on filter/search change
  const handleFilterChange = (newFilter: StatusFilter) => {
    setFilter(newFilter);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  const statusTabs: { value: StatusFilter; label: string }[] = [
    { value: "ALL", label: t.jobs.all },
    { value: "PUBLISHED", label: t.jobs.published },
    { value: "MATCHED", label: t.jobs.matched },
    { value: "IN_PROGRESS", label: t.jobs.inProgress },
    { value: "COMPLETED", label: t.jobs.completed },
    { value: "CANCELLED", label: t.jobs.cancelled },
  ];

  const STATUS_OPTIONS = [
    { value: "DRAFT", label: t.jobs.draft },
    { value: "PUBLISHED", label: t.jobs.published },
    { value: "MATCHED", label: t.jobs.matched },
    { value: "IN_PROGRESS", label: t.jobs.inProgress },
    { value: "COMPLETED", label: t.jobs.completed },
    { value: "CANCELLED", label: t.jobs.cancelled },
  ];

  // Action state
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showForceModal, setShowForceModal] = useState(false);
  const [targetJob, setTargetJob] = useState<AdminJob | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  /* ---- Sort handler ---- */
  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  /* ---- Sort icon component ---- */
  const SortIcon = ({ colKey }: { colKey: SortKey }) => {
    if (sortKey !== colKey) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-neutral-300 ms-1" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="w-3.5 h-3.5 text-brand-600 ms-1" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-brand-600 ms-1" />
    );
  };

  /* ---- Sorted jobs (client-side sort on server-filtered page) ---- */
  const filteredJobs = useMemo(() => {
    // La copie n est jamais reaffectee : elle est triee en place.
    const jobs = [...allJobs];

    // Client-side sort only (filtering is server-side now)
    jobs.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "id":
          cmp = a.id - b.id;
          break;
        case "price":
          cmp = (a.price || 0) - (b.price || 0);
          break;
        case "created_at":
          cmp =
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case "status":
          cmp = (a.status || "").localeCompare(b.status || "");
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return jobs;
  }, [allJobs, sortKey, sortDir]);

  /* ---- Navigate to job detail ---- */
  const handleRowClick = (job: AdminJob) => {
    router.push(`/admin/jobs/${job.id}`);
  };

  /* ---- Show feedback ---- */
  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  /* ---- Action handlers ---- */
  const { openCancelModal, openForceModal, confirmCancel, confirmForceStatus } =
    useAdminJobActions({
      setTargetJob,
      setActionReason,
      setShowCancelModal,
      setNewStatus,
      setShowForceModal,
      targetJob,
      actionReason,
      setActionLoading,
      showFeedback,
      refetch,
      newStatus,
    });

  /* ---- Column definitions ---- */
  const columns = useJobColumns({
    t,
    handleSort,
    SortIcon,
    openCancelModal,
    openForceModal,
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`fixed top-6 end-6 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium transition-all animate-slide-in-r ${
            feedback.type === "success"
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-error-50 text-error-700 border border-error-200"
          }`}
        >
          {feedback.message}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[21px] font-extrabold tracking-heading text-ink-900 dark:text-white">
            {t.jobs.title}
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400">
            {t.jobs.subtitle}
          </p>
        </div>
        <button
          onClick={() => {
            const rows = filteredJobs.map((j) => ({
              ID: j.id,
              Titre: j.title || "",
              Client: j.clientName || "",
              Transporteur: j.transporterName || "",
              Statut: j.status,
              Montant: j.price ?? 0,
              Offres: j.offer_count ?? 0,
              Date: j.created_at ? formatDate(j.created_at) : "",
            }));
            const headers = Object.keys(rows[0] || {}).join(",");
            const csv = [
              headers,
              ...rows.map((r) =>
                Object.values(r)
                  .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                  .join(","),
              ),
            ].join("\n");
            const blob = new Blob(["\uFEFF" + csv], {
              type: "text/csv;charset=utf-8;",
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `jobs_export_${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-12 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600 mx-auto mb-4" />
          <p className="text-neutral-500 dark:text-neutral-400">
            {t.jobs.loading}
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
          {/* Controls: Status Tabs + Search */}
          <JobsControlsBar
            statusTabs={statusTabs}
            filter={filter}
            totalCount={totalCount}
            allJobs={allJobs}
            handleFilterChange={handleFilterChange}
            searchQuery={searchQuery}
            handleSearchChange={handleSearchChange}
            t={t}
          />

          {/* Stats Bar */}
          <JobsStatsBar t={t} filteredJobs={filteredJobs} />

          {/* Jobs Table */}
          <DataTable
            columns={columns}
            data={filteredJobs}
            onRowClick={handleRowClick}
            emptyMessage="Aucun job trouvé pour ce filtre"
          />

          {/* J1: Server-side Pagination */}
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={totalCount}
            pageSize={PAGE_SIZE}
          />
        </>
      )}

      {/* ---------- Cancel Modal ---------- */}
      <JobCancelModal
        showCancelModal={showCancelModal}
        targetJob={targetJob}
        t={t}
        setShowCancelModal={setShowCancelModal}
        actionReason={actionReason}
        setActionReason={setActionReason}
        confirmCancel={confirmCancel}
        actionLoading={actionLoading}
      />

      {/* ---------- Force Status Modal ---------- */}
      <JobForceStatusModal
        showForceModal={showForceModal}
        targetJob={targetJob}
        t={t}
        setShowForceModal={setShowForceModal}
        newStatus={newStatus}
        setNewStatus={setNewStatus}
        STATUS_OPTIONS={STATUS_OPTIONS}
        actionReason={actionReason}
        setActionReason={setActionReason}
        confirmForceStatus={confirmForceStatus}
        actionLoading={actionLoading}
      />
    </div>
  );
}
