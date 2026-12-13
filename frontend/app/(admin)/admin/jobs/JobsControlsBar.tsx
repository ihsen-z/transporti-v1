"use client";

import type { AdminTranslationKeys } from "@/lib/i18n/useAppI18n";
import { Search } from "lucide-react";
import { type AdminJob } from "@/lib/services/types";
import type { StatusFilter } from "./adminJobsTypes";

interface JobsControlsBarProps {
  statusTabs: { value: StatusFilter; label: string }[];
  filter: StatusFilter;
  totalCount: number;
  allJobs: AdminJob[];
  handleFilterChange: (newFilter: StatusFilter) => void;
  searchQuery: string;
  handleSearchChange: (value: string) => void;
  t: AdminTranslationKeys;
}

/** Onglets par statut et champ de recherche. */
export default function JobsControlsBar({
  statusTabs,
  filter,
  totalCount,
  allJobs,
  handleFilterChange,
  searchQuery,
  handleSearchChange,
  t,
}: JobsControlsBarProps) {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Status Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {statusTabs.map((tab) => {
            const isActive = filter === tab.value;
            const count =
              tab.value === "ALL"
                ? totalCount
                : allJobs.filter((j) => j.status === tab.value).length;

            return (
              <button
                key={tab.value}
                onClick={() => handleFilterChange(tab.value)}
                className={`
                      px-4 py-2 rounded-lg text-sm font-medium transition-all
                      ${
                        isActive
                          ? "bg-brand-600 text-white shadow-sm"
                          : "bg-surface dark:bg-[#1e293b] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-600"
                      }
                    `}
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

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={t.jobs.searchPlaceholder}
            className="ps-9 pe-4 py-2 bg-surface dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-600 rounded-lg text-sm text-neutral-900 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 w-full sm:w-80"
          />
        </div>
      </div>
    </>
  );
}
