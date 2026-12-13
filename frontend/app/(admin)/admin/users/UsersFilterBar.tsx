"use client";

import type { AdminTranslationKeys } from "@/lib/i18n/useAppI18n";
import { type AdminUser } from "@/lib/services/types";
import { Search, X } from "lucide-react";
import type { RoleFilter } from "./adminUsersTypes";

interface UsersFilterBarProps {
  roleTabs: { value: RoleFilter; label: string }[];
  filter: RoleFilter;
  totalCount: number;
  allUsers: AdminUser[];
  handleFilterChange: (newFilter: RoleFilter) => void;
  searchQuery: string;
  handleSearchChange: (value: string) => void;
  t: AdminTranslationKeys;
}

/** Onglets par rôle et champ de recherche. */
export default function UsersFilterBar({
  roleTabs,
  filter,
  totalCount,
  allUsers,
  handleFilterChange,
  searchQuery,
  handleSearchChange,
  t,
}: UsersFilterBarProps) {
  return (
    <>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {roleTabs.map((tab) => {
            const isActive = filter === tab.value;
            const count =
              tab.value === "ALL"
                ? totalCount
                : allUsers.filter((u) => u.role === tab.value).length;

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

        {/* Search Bar (R3) */}
        <div className="relative w-full sm:w-80">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={t.users.searchPlaceholder}
            className="w-full ps-10 pe-4 py-2.5 bg-surface dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-600 rounded-xl text-sm text-neutral-900 dark:text-neutral-200 placeholder:text-neutral-400 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => handleSearchChange("")}
              className="absolute end-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-neutral-100 rounded"
            >
              <X className="w-3.5 h-3.5 text-neutral-400" />
            </button>
          )}
        </div>
      </div>
    </>
  );
}
