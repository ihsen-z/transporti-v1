"use client";

import { useId } from "react";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import Link from "next/link";
import StatusBadge from "@/components/admin/StatusBadge";
import { formatTimeAgoShort } from "@/lib/format";
import { type BackendDispute } from "@/lib/services/admin";
import {
  Search as SearchIcon,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";
import { reasonLabels, statusColors, statusLabels } from "./disputeTypes";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useI18n } from "@/lib/i18n/useAppI18n";

interface DisputeDetailDrawerProps {
  selectedDispute: BackendDispute | null;
  setSelectedDispute: Dispatch<SetStateAction<BackendDispute | null>>;
  handleInvestigate: (id: number) => Promise<void>;
  actionLoading: boolean;
  handleResolve: (id: number) => void;
  handleReject: (id: number) => void;
}

/** Tiroir de détail d'un litige. */
export default function DisputeDetailDrawer({
  selectedDispute,
  setSelectedDispute,
  handleInvestigate,
  actionLoading,
  handleResolve,
  handleReject,
}: DisputeDetailDrawerProps) {
  const { t } = useI18n();
  const titreId = useId();
  // Un tiroir n'a pas la forme de `Modal`, mais il en partage le clavier :
  // Échap, piège de focus et retour du focus à la fermeture.
  const tiroirRef = useDialogA11y<HTMLDivElement>({
    open: selectedDispute !== null,
    onClose: () => setSelectedDispute(null),
  });
  return (
    <>
      {selectedDispute && (
        <div className="fixed inset-0 animate-overlay-in bg-black/40 z-50 flex justify-end">
          <div
            ref={tiroirRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titreId}
            className="animate-slide-in-r bg-surface dark:bg-[#1e293b] w-full max-w-lg h-full overflow-y-auto shadow-2xl"
          >
            <div className="p-6 border-b border-line dark:border-neutral-700 flex items-center justify-between">
              <h2
                id={titreId}
                className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white"
              >
                Litige #{selectedDispute.id}
              </h2>
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setSelectedDispute(null)}
                className="text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 text-xl"
              >
                ×
              </button>
            </div>

            <div className="p-6 flex flex-col gap-6">
              {/* Status */}
              <div className="flex items-center gap-3">
                <StatusBadge
                  status={statusLabels[selectedDispute.status]}
                  colorClass={statusColors[selectedDispute.status]}
                  size="md"
                />
                <span className="text-sm text-neutral-500">
                  Ouvert {formatTimeAgoShort(selectedDispute.created_at)}
                </span>
              </div>

              {/* Job Info */}
              <div className="bg-neutral-50 dark:bg-[#0f172a] rounded-xl p-4">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                  Mission concernée
                </p>
                <p className="font-medium text-neutral-900 dark:text-white">
                  {reasonLabels[selectedDispute.reason] ||
                    selectedDispute.reason}
                </p>
                <Link
                  href={`/admin/jobs/${selectedDispute.job_summary?.id || selectedDispute.job}`}
                  className="text-sm text-brand-600 dark:text-brand-400 hover:underline"
                >
                  Job #{selectedDispute.job_summary?.id || selectedDispute.job}
                </Link>
                {selectedDispute.job_summary?.pickup && (
                  <p className="text-xs text-neutral-400 mt-1">
                    {selectedDispute.job_summary.pickup} →{" "}
                    {selectedDispute.job_summary.dropoff}
                  </p>
                )}
              </div>

              {/* Opened By */}
              <div className="bg-brand-600/5 rounded-xl p-3">
                <p className="text-xs text-brand-600 mb-1">Plaignant</p>
                <p className="font-medium text-neutral-900 dark:text-white text-sm">
                  {selectedDispute.opened_by_name}
                </p>
              </div>

              {/* Description */}
              <div>
                <p className="text-xs text-neutral-500 mb-2">
                  Description du litige
                </p>
                <p className="text-sm text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-[#0f172a] rounded-xl p-4">
                  {selectedDispute.description}
                </p>
              </div>

              {/* Resolution Notes */}
              {selectedDispute.resolution_notes && (
                <div className="bg-green-50 rounded-tile p-4">
                  <p className="text-xs text-green-600 mb-1">Résolution</p>
                  <p className="text-sm text-green-800">
                    {selectedDispute.resolution_notes}
                  </p>
                  {selectedDispute.resolved_by_name && (
                    <p className="text-xs text-green-600 mt-2">
                      Par {selectedDispute.resolved_by_name}
                    </p>
                  )}
                </div>
              )}

              {/* Actions */}
              {(selectedDispute.status === "OPEN" ||
                selectedDispute.status === "INVESTIGATING") && (
                <div className="flex gap-3 pt-4 border-t border-line dark:border-neutral-700">
                  {selectedDispute.status === "OPEN" && (
                    <button
                      onClick={() => handleInvestigate(selectedDispute.id)}
                      disabled={actionLoading}
                      className="flex-1 bg-brand-600 text-white py-2.5 rounded-xl font-medium hover:bg-brand-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {actionLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <SearchIcon className="w-4 h-4" />
                      )}
                      Investiguer
                    </button>
                  )}
                  <button
                    onClick={() => handleResolve(selectedDispute.id)}
                    disabled={actionLoading}
                    className="flex-1 bg-green-600 text-white py-2.5 rounded-xl font-medium hover:bg-green-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Résoudre
                  </button>
                  <button
                    onClick={() => handleReject(selectedDispute.id)}
                    disabled={actionLoading}
                    className="flex-1 bg-error-600 text-white py-2.5 rounded-xl font-medium hover:bg-red-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    Rejeter
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
