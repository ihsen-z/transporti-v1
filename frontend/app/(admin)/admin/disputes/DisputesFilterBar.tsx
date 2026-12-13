"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { type BackendDispute } from "@/lib/services/admin";
import { Search as SearchIcon } from "lucide-react";
import { type FilterTab } from "./disputeTypes";

interface DisputesFilterBarProps {
  filterTabs: { value: FilterTab; label: string }[];
  filter: FilterTab;
  disputes: BackendDispute[];
  setFilter: Dispatch<SetStateAction<FilterTab>>;
  searchQuery: string;
  setSearchQuery: Dispatch<SetStateAction<string>>;
}

/** Onglets par statut et champ de recherche. */
export default function DisputesFilterBar({
  filterTabs,
  filter,
  disputes,
  setFilter,
  searchQuery,
  setSearchQuery,
}: DisputesFilterBarProps) {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex flex-wrap gap-2 flex-1">
          {filterTabs.map((tab) => {
            const isActive = filter === tab.value;
            const count =
              tab.value === "ALL"
                ? disputes.length
                : disputes.filter((d) => d.status === tab.value).length;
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
          <SearchIcon className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un litige..."
            className="ps-9 pe-4 py-2 bg-white dark:bg-[#0f172a] border border-neutral-200 dark:border-neutral-600 rounded-lg text-sm text-neutral-900 dark:text-neutral-200 placeholder:text-neutral-400 focus:ring-2 focus:ring-brand-500 w-full sm:w-64"
          />
        </div>
      </div>
    </>
  );
}
