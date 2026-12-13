"use client";

import type { AdminTranslationKeys } from "@/lib/i18n/useAppI18n";
import { type AdminUser } from "@/lib/services/types";

interface UsersStatsBarProps {
  t: AdminTranslationKeys;
  filteredUsers: AdminUser[];
  activeUsers: number;
  suspendedUsers: number;
  avgTrustScore: number;
}

/** Résumé chiffré de la liste affichée. */
export default function UsersStatsBar({
  t,
  filteredUsers,
  activeUsers,
  suspendedUsers,
  avgTrustScore,
}: UsersStatsBarProps) {
  return (
    <>
      <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
        <div className="flex flex-wrap gap-6 text-sm">
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              {t.users.displayed}:
            </span>
            <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
              {filteredUsers.length}
            </span>
          </div>
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              {t.users.activeCount}:
            </span>
            <span className="ms-2 font-semibold text-green-600">
              {activeUsers}
            </span>
          </div>
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              {t.users.suspended}:
            </span>
            <span className="ms-2 font-semibold text-error-600">
              {suspendedUsers}
            </span>
          </div>
          <div>
            <span className="text-neutral-500 dark:text-neutral-400">
              {t.users.avgTrust}:
            </span>
            <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
              {avgTrustScore}/100
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
