"use client";

import { formatCurrency } from "@/lib/format";
import { type AdminPayment } from "@/lib/services/types";

interface EscrowStatusSummaryProps {
  payments: AdminPayment[];
}

/** Répartition des séquestres par statut. */
export default function EscrowStatusSummary({
  payments,
}: EscrowStatusSummaryProps) {
  return (
    <>
      <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-6 transition-colors duration-300">
        <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white mb-4">
          Répartition des Escrows
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { status: "PENDING", label: "En attente", color: "bg-orange-500" },
            { status: "HELD", label: "Retenus", color: "bg-brand-600" },
            { status: "RELEASED", label: "Libérés", color: "bg-green-500" },
            { status: "REFUNDED", label: "Remboursés", color: "bg-blue-600" },
            { status: "BLOCKED", label: "Bloqués", color: "bg-error-500" },
          ].map((item) => {
            const count = payments.filter(
              (p) => p.status === item.status,
            ).length;
            const amount = payments
              .filter((p) => p.status === item.status)
              .reduce((sum, p) => sum + p.amount, 0);

            return (
              <div
                key={item.status}
                className="text-center p-4 bg-neutral-50 dark:bg-[#0f172a] rounded-lg transition-colors duration-300"
              >
                <div
                  className={`w-3 h-3 ${item.color} rounded-full mx-auto mb-2`}
                ></div>
                <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  {item.label}
                </p>
                <p className="text-[21px] font-extrabold tracking-heading text-ink-900 dark:text-white mt-1">
                  {count}
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {formatCurrency(amount)}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
