"use client";

import { Unlock, RotateCcw } from "lucide-react";
import { PaymentStatusBadge } from "@/components/admin/StatusBadge";
import { formatCurrency, formatDate } from "@/lib/format";
import { type AdminPayment } from "@/lib/services/types";

interface usePaymentColumnsOptions {
  openEscrowModal: (type: "release" | "refund", payment: AdminPayment) => void;
}

/** Colonnes du tableau des paiements. */
export function usePaymentColumns({
  openEscrowModal,
}: usePaymentColumnsOptions) {
  const columns = [
    {
      key: "id",
      header: "ID",
      width: "w-16",
      render: (p: AdminPayment) => (
        <span className="font-mono text-neutral-500 dark:text-neutral-400">
          #{p.id}
        </span>
      ),
    },
    {
      key: "jobId",
      header: "Job",
      render: (p: AdminPayment) => (
        <span className="font-mono text-brand-600 dark:text-brand-400">
          #{p.jobId}
        </span>
      ),
    },
    {
      key: "clientName",
      header: "Client",
    },
    {
      key: "transporterName",
      header: "Transporteur",
      render: (p: AdminPayment) => (
        <span
          className={
            p.transporterName === "-"
              ? "text-neutral-400 dark:text-neutral-500"
              : ""
          }
        >
          {p.transporterName}
        </span>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (p: AdminPayment) => (
        <span
          className={`px-2 py-1 rounded text-xs font-medium ${
            p.type === "ESCROW"
              ? "bg-blue-50 text-blue-700 dark:bg-brand-400/10 dark:text-brand-400"
              : "bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-400"
          }`}
        >
          {p.type}
        </span>
      ),
    },
    {
      key: "status",
      header: "Statut",
      render: (p: AdminPayment) => <PaymentStatusBadge status={p.status} />,
    },
    {
      key: "amount",
      header: "Montant",
      render: (p: AdminPayment) => (
        <span className="font-semibold text-neutral-900 dark:text-white">
          {formatCurrency(p.amount)}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Date",
      render: (p: AdminPayment) => (
        <span className="text-neutral-500 dark:text-neutral-400 text-sm">
          {formatDate(p.createdAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (p: AdminPayment) => {
        const canRelease = p.status === "HELD";
        const canRefund = p.status === "HELD" || p.status === "BLOCKED";

        if (!canRelease && !canRefund) {
          return (
            <span className="text-neutral-400 dark:text-neutral-500 text-xs">
              —
            </span>
          );
        }

        return (
          <div className="flex items-center gap-1.5">
            {canRelease && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openEscrowModal("release", p);
                }}
                className="p-1.5 rounded-lg bg-green-50 text-green-600 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/40 transition-colors"
                title="Libérer l'escrow"
              >
                <Unlock className="w-4 h-4" />
              </button>
            )}
            {canRefund && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openEscrowModal("refund", p);
                }}
                className="p-1.5 rounded-lg bg-error-50 text-error-600 hover:bg-error-100 dark:bg-red-900/20 dark:text-error-400 dark:hover:bg-red-900/40 transition-colors"
                title="Rembourser l'escrow"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return columns;
}
