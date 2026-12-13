"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Ban, CheckCircle, X, Loader2 } from "lucide-react";

interface UsersBulkActionBarProps {
  selectedIds: Set<number>;
  handleBulkAction: (action: "suspend" | "activate") => Promise<void>;
  bulkLoading: boolean;
  setSelectedIds: Dispatch<SetStateAction<Set<number>>>;
}

/** Actions groupées sur les comptes cochés. */
export default function UsersBulkActionBar({
  selectedIds,
  handleBulkAction,
  bulkLoading,
  setSelectedIds,
}: UsersBulkActionBarProps) {
  return (
    <>
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-5 py-3 bg-surface dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-700 rounded-2xl shadow-2xl">
          <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            {selectedIds.size} sélectionné{selectedIds.size > 1 ? "s" : ""}
          </span>
          <div className="w-px h-6 bg-neutral-200 dark:bg-neutral-700" />
          <button
            onClick={() => handleBulkAction("suspend")}
            disabled={bulkLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-error-50 dark:bg-red-900/20 text-error-700 dark:text-error-400 rounded-lg text-sm font-medium hover:bg-error-100 dark:hover:bg-red-900/40 transition-colors disabled:opacity-50"
          >
            {bulkLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Ban className="w-3.5 h-3.5" />
            )}
            Suspendre
          </button>
          <button
            onClick={() => handleBulkAction("activate")}
            disabled={bulkLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-lg text-sm font-medium hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors disabled:opacity-50"
          >
            {bulkLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle className="w-3.5 h-3.5" />
            )}
            Activer
          </button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
            title="Annuler la sélection"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}
