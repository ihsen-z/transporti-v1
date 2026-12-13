"use client";

import type { AdminTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Search } from "lucide-react";
import { type AdminPayment } from "@/lib/services/types";
import type { PaymentStatusFilter } from "./adminPaymentsTypes";

interface PaymentsFilterBarProps {
  t: AdminTranslationKeys;
  searchQuery: string;
  setSearchQuery: Dispatch<SetStateAction<string>>;
  setPage: Dispatch<SetStateAction<number>>;
  handleStatusFilter: (f: PaymentStatusFilter) => void;
  statusFilter: PaymentStatusFilter;
  payments: AdminPayment[];
}

/** Recherche et filtres par statut. */
export default function PaymentsFilterBar({
  t,
  searchQuery,
  setSearchQuery,
  setPage,
  handleStatusFilter,
  statusFilter,
  payments,
}: PaymentsFilterBarProps) {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            placeholder={t.payments?.searchPlaceholder || "Rechercher..."}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            className="w-full ps-10 pe-4 py-2 border border-neutral-200 dark:border-neutral-600 rounded-lg text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:ring-2 focus:ring-brand-500 transition-colors"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "ALL", label: t.payments?.allStatuses || "Tous" },
              { key: "HELD", label: t.payments?.heldFilter || "En attente" },
              {
                key: "RELEASED",
                label: t.payments?.releasedFilter || "Libérés",
              },
              {
                key: "REFUNDED",
                label: t.payments?.refundedFilter || "Remboursés",
              },
              { key: "BLOCKED", label: "Bloqués" },
            ] as { key: PaymentStatusFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === tab.key
                  ? "bg-brand-600 text-white"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
              }`}
            >
              {tab.label}
              {tab.key !== "ALL" && (
                <span className="ms-1.5 opacity-70">
                  ({payments.filter((p) => p.status === tab.key).length})
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
