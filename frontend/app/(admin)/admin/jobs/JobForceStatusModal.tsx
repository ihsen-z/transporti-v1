"use client";

import { useId } from "react";
import type { AdminTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { RefreshCw, X, Loader2 } from "lucide-react";
import { type AdminJob } from "@/lib/services/types";
import { Modal } from "@/components/ui/Modal";

interface JobForceStatusModalProps {
  showForceModal: boolean;
  targetJob: AdminJob | null;
  t: AdminTranslationKeys;
  setShowForceModal: Dispatch<SetStateAction<boolean>>;
  newStatus: string;
  setNewStatus: Dispatch<SetStateAction<string>>;
  STATUS_OPTIONS: (
    | { value: string; label: "Brouillon" }
    | { value: string; label: "Publiés" }
    | { value: string; label: "Matchés" }
    | { value: string; label: "En cours" }
    | { value: string; label: "Terminés" }
    | { value: string; label: "Annulés" }
  )[];
  actionReason: string;
  setActionReason: Dispatch<SetStateAction<string>>;
  confirmForceStatus: () => Promise<void>;
  actionLoading: boolean;
}

/** Fenêtre de changement de statut forcé. */
export default function JobForceStatusModal({
  showForceModal,
  targetJob,
  t,
  setShowForceModal,
  newStatus,
  setNewStatus,
  STATUS_OPTIONS,
  actionReason,
  setActionReason,
  confirmForceStatus,
  actionLoading,
}: JobForceStatusModalProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  return (
    <>
      {showForceModal && targetJob && (
        <Modal
          open
          bare
          labelledBy={`${uid}-titre`}
          onClose={() => setShowForceModal(false)}
          closeDisabled={actionLoading}
          size="md"
          panelClassName="dark:bg-[#1e293b]"
        >
          <>
            <div className="flex items-center justify-between px-6 py-4 border-b border-line">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-warning-100 flex items-center justify-center">
                  <RefreshCw className="w-5 h-5 text-warning-600" />
                </div>
                <div>
                  <h3
                    id={`${uid}-titre`}
                    className="font-bold text-neutral-900 dark:text-white"
                  >
                    {t.jobs.changeStatus} — Job #{targetJob.id}
                  </h3>
                  <p className="text-xs text-neutral-500">
                    {t.jobs.currentStatus}:{" "}
                    <span className="font-medium">{targetJob.status}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowForceModal(false)}
                aria-label={t.common.close}
                className="p-1 hover:bg-neutral-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <label htmlFor={`${uid}-statut`} className="label mb-[7px]">
                  {t.jobs.newStatus} *
                </label>
                <select
                  id={`${uid}-statut`}
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 bg-white"
                >
                  <option value="">{t.jobs.selectStatus}</option>
                  {STATUS_OPTIONS.filter(
                    (s) => s.value !== targetJob.status,
                  ).map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor={`${uid}-justification`}
                  className="label mb-[7px]"
                >
                  {t.jobs.justification} *
                </label>
                <textarea
                  id={`${uid}-justification`}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder={t.jobs.justificationPlaceholder}
                  className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 resize-none"
                  rows={3}
                />
                {newStatus === "CANCELLED" && (
                  <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {t.jobs.cancelReasonShared}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-line dark:border-neutral-700 bg-neutral-50 dark:bg-[#0f172a]">
              <button
                onClick={() => setShowForceModal(false)}
                className="px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={confirmForceStatus}
                disabled={!actionReason.trim() || !newStatus || actionLoading}
                className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-sm font-medium rounded-lg hover:bg-amber-700 transition-colors disabled:opacity-50"
              >
                {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                {t.jobs.applyChange}
              </button>
            </div>
          </>
        </Modal>
      )}
    </>
  );
}
