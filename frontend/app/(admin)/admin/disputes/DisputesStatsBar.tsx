"use client";

import { type BackendDispute } from "@/lib/services/admin";

interface DisputesStatsBarProps {
  filtered: BackendDispute[];
  openCount: number;
  investigatingCount: number;
}

/** Résumé chiffré des litiges. */
export default function DisputesStatsBar({
  filtered,
  openCount,
  investigatingCount,
}: DisputesStatsBarProps) {
  return (
    <>
      <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
        <div className="flex flex-wrap gap-6 text-sm">
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              Total:
            </span>
            <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
              {filtered.length}
            </span>
          </div>
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              Ouverts:
            </span>
            <span className="ms-2 font-semibold text-error-600">
              {openCount}
            </span>
          </div>
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              En investigation:
            </span>
            <span className="ms-2 font-semibold text-brand-600 dark:text-brand-400">
              {investigatingCount}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
