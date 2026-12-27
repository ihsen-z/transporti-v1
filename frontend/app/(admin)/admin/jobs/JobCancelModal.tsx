"use client";

import { useId } from "react";
import type { AdminTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Ban, X, Loader2, AlertTriangle } from "lucide-react";
import { type AdminJob } from "@/lib/services/types";
import { Modal } from "@/components/ui/Modal";

interface JobCancelModalProps {
  showCancelModal: boolean;
  targetJob: AdminJob | null;
  t: AdminTranslationKeys;
  setShowCancelModal: Dispatch<SetStateAction<boolean>>;
  actionReason: string;
  setActionReason: Dispatch<SetStateAction<string>>;
  confirmCancel: () => Promise<void>;
  actionLoading: boolean;
}

/** Fenêtre d'annulation d'un transport. */
export default function JobCancelModal({
  showCancelModal,
  targetJob,
  t,
  setShowCancelModal,
  actionReason,
  setActionReason,
  confirmCancel,
  actionLoading,
}: JobCancelModalProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  return (
    <>
      {showCancelModal && targetJob && (
        <Modal
          open
          bare
          labelledBy={`${uid}-titre`}
          onClose={() => setShowCancelModal(false)}
          closeDisabled={actionLoading}
          size="md"
          panelClassName="dark:bg-[#1e293b]"
        >
          <>
            <div className="flex items-center justify-between px-6 py-4 border-b border-line">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-error-100 flex items-center justify-center">
                  <Ban className="w-5 h-5 text-error-600" />
                </div>
                <div>
                  <h3
                    id={`${uid}-titre`}
                    className="font-bold text-neutral-900 dark:text-white"
                  >
                    {t.jobs.cancelJob} #{targetJob.id}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {targetJob.title || `Job #${targetJob.id}`} — Statut actuel:{" "}
                    {targetJob.status}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                aria-label={t.common.close}
                className="p-1 hover:bg-neutral-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="bg-error-50 border border-error-200 rounded-xl p-3 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-error-500 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-error-700">{t.jobs.cancelWarning}</p>
              </div>
              <div>
                <label htmlFor={`${uid}-motif`} className="label mb-[7px]">
                  {t.jobs.cancelReason} *
                </label>
                <textarea
                  id={`${uid}-motif`}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder={t.jobs.cancelReasonPlaceholder}
                  className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 resize-none"
                  rows={3}
                />
                <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                  {t.jobs.cancelReasonShared}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-line dark:border-neutral-700 bg-neutral-50 dark:bg-[#0f172a]">
              <button
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={confirmCancel}
                disabled={!actionReason.trim() || actionLoading}
                className="flex items-center gap-2 px-4 py-2 bg-error-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                {t.jobs.confirmCancel}
              </button>
            </div>
          </>
        </Modal>
      )}
    </>
  );
}
