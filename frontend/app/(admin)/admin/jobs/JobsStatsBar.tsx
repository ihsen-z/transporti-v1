"use client";

import type { AdminTranslationKeys } from "@/lib/i18n/useAppI18n";
import { formatCurrency } from "@/lib/format";
import { type AdminJob } from "@/lib/services/types";

interface JobsStatsBarProps {
  t: AdminTranslationKeys;
  filteredJobs: AdminJob[];
}

/** Résumé chiffré des transports. */
export default function JobsStatsBar({ t, filteredJobs }: JobsStatsBarProps) {
  return (
    <>
      <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
        <div className="flex flex-wrap gap-6 text-sm">
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              {t.jobs.totalDisplayed}:
            </span>
            <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
              {filteredJobs.length} jobs
            </span>
          </div>
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              {t.jobs.totalValue}:
            </span>
            <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
              {formatCurrency(
                filteredJobs.reduce((sum, j) => sum + (j.price || 0), 0),
              )}
            </span>
          </div>
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              {t.jobs.totalOffers}:
            </span>
            <span className="ms-2 font-semibold text-brand-600 dark:text-brand-400">
              {filteredJobs.reduce((sum, j) => sum + (j.offersCount || 0), 0)}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
