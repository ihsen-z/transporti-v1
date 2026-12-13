"use client";

import { useState, useMemo } from "react";
import {
  AlertTriangle,
  Loader2,
  AlertCircle,
  Unlock,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

import DataTable from "@/components/admin/DataTable";
import Pagination from "@/components/admin/Pagination";

import { useAdminPayments, useAdminStats } from "@/hooks/useAdminData";
import { formatCurrency } from "@/lib/format";
import { type AdminPayment } from "@/lib/services/types";

import { useI18n } from "@/lib/i18n/useAppI18n";
import type { PaymentStatusFilter } from "./adminPaymentsTypes";
import { useEscrowActions } from "./useEscrowActions";
import { usePaymentColumns } from "./usePaymentColumns";
import PaymentsKpis from "./PaymentsKpis";
import EscrowStatusSummary from "./EscrowStatusSummary";
import PaymentsFilterBar from "./PaymentsFilterBar";
import EscrowActionModal from "./EscrowActionModal";

export default function AdminPaymentsPage() {
  const {
    data: payments,
    loading: loadingPayments,
    error: errorPayments,
    refetch: refetchPayments,
  } = useAdminPayments();
  const { data: stats, loading: loadingStats } = useAdminStats();

  // Escrow action modal state
  const [escrowModal, setEscrowModal] = useState<{
    open: boolean;
    type: "release" | "refund";
    payment: AdminPayment | null;
  }>({ open: false, type: "release", payment: null });
  const [escrowReason, setEscrowReason] = useState("");
  const [escrowLoading, setEscrowLoading] = useState(false);
  const [escrowSuccess, setEscrowSuccess] = useState<string | null>(null);
  const [escrowError, setEscrowError] = useState<string | null>(null);

  // Search, filter, pagination state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<PaymentStatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const { t } = useI18n();

  const loading = loadingPayments || loadingStats;

  // Group payments by status
  const heldPayments = payments.filter((p) => p.status === "HELD");
  const blockedPayments = payments.filter((p) => p.status === "BLOCKED");

  // Filtered + searched payments
  const filteredPayments = useMemo(() => {
    let result = [...payments];
    if (statusFilter !== "ALL") {
      result = result.filter((p) => p.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          (p.clientName || "").toLowerCase().includes(q) ||
          (p.transporterName || "").toLowerCase().includes(q) ||
          String(p.id).includes(q) ||
          String(p.jobId).includes(q),
      );
    }
    return result;
  }, [payments, statusFilter, searchQuery]);

  const totalPages = Math.ceil(filteredPayments.length / pageSize);
  const paginatedPayments = filteredPayments.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );

  // Reset page when filter changes
  const handleStatusFilter = (f: PaymentStatusFilter) => {
    setStatusFilter(f);
    setPage(1);
  };

  // --- Escrow action handlers ---
  const { openEscrowModal, closeEscrowModal, handleEscrowAction } =
    useEscrowActions({
      setEscrowModal,
      setEscrowReason,
      setEscrowSuccess,
      setEscrowError,
      escrowModal,
      escrowReason,
      setEscrowLoading,
      refetchPayments,
    });

  const columns = usePaymentColumns({ openEscrowModal });

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Chargement des paiements...
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (errorPayments) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3 text-center">
          <AlertCircle className="w-8 h-8 text-error-500" />
          <p className="text-sm text-error-600">
            Erreur: {errorPayments.message}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[21px] font-extrabold tracking-heading text-ink-900 dark:text-white">
            Paiements
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400">
            Gestion financière et suivi des escrows
          </p>
        </div>
      </div>

      {/* Success toast */}
      {escrowSuccess && (
        <div className="bg-green-50 border border-green-200 dark:bg-green-900/20 dark:border-green-800 rounded-xl p-4 flex items-center gap-3 animate-fade-in-up">
          <ShieldCheck className="w-5 h-5 text-green-600 dark:text-green-400" />
          <p className="text-green-800 dark:text-green-300 font-medium">
            {escrowSuccess}
          </p>
        </div>
      )}

      {/* Financial KPIs */}
      <PaymentsKpis
        stats={stats}
        heldPayments={heldPayments}
        blockedPayments={blockedPayments}
      />

      {/* Escrow Status Summary */}
      <EscrowStatusSummary payments={payments} />

      {/* Blocked Escrows Alert */}
      {blockedPayments.length > 0 && (
        <div className="bg-error-50 dark:bg-red-900/20 border border-error-200 dark:border-red-800 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-error-600 dark:text-error-400 mt-0.5" />
          <div>
            <p className="font-semibold text-error-700 dark:text-red-300">
              {blockedPayments.length} escrow(s) bloqué(s) nécessitant attention
            </p>
            <p className="text-sm text-error-600 dark:text-error-400 mt-1">
              Montant total bloqué:{" "}
              {formatCurrency(
                blockedPayments.reduce((s, p) => s + p.amount, 0),
              )}
            </p>
          </div>
        </div>
      )}

      {/* Transactions Table */}
      <div>
        <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white mb-4">
          Toutes les Transactions
        </h2>

        {/* Search + Status Filters */}
        <PaymentsFilterBar
          t={t}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          setPage={setPage}
          handleStatusFilter={handleStatusFilter}
          statusFilter={statusFilter}
          payments={payments}
        />

        {/* Summary bar */}
        <div className="flex items-center gap-4 text-xs text-neutral-500 dark:text-neutral-400 mb-3">
          <span>
            {t.payments?.displayed || "Affichées"}: {filteredPayments.length}
          </span>
          <span>
            {t.payments?.totalValue || "Valeur totale"}:{" "}
            {formatCurrency(filteredPayments.reduce((s, p) => s + p.amount, 0))}
          </span>
        </div>

        <DataTable
          columns={columns}
          data={paginatedPayments}
          emptyMessage="Aucune transaction trouvée"
        />

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-4">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              totalItems={filteredPayments.length}
              pageSize={pageSize}
            />
          </div>
        )}
      </div>

      {/* Admin Escrow Info */}
      <div className="bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800 rounded-xl p-4 text-center">
        <p className="text-sm text-brand-700 dark:text-brand-300">
          <ShieldCheck className="w-4 h-4 inline me-1" />
          Actions d&apos;escrow disponibles — Utilisez les boutons{" "}
          <Unlock className="w-3.5 h-3.5 inline text-green-600" /> (Libérer) et{" "}
          <RotateCcw className="w-3.5 h-3.5 inline text-error-600" />{" "}
          (Rembourser) sur chaque transaction éligible
        </p>
      </div>

      {/* Escrow Action Modal */}
      <EscrowActionModal
        escrowModal={escrowModal}
        closeEscrowModal={closeEscrowModal}
        escrowReason={escrowReason}
        setEscrowReason={setEscrowReason}
        escrowError={escrowError}
        escrowLoading={escrowLoading}
        handleEscrowAction={handleEscrowAction}
      />
    </div>
  );
}
