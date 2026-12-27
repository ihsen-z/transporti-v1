"use client";

import { useId } from "react";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface DisputeRejectModalProps {
  showRejectModal: boolean;
  pendingActionId: number | null;
  resolveNotes: string;
  setResolveNotes: Dispatch<SetStateAction<string>>;
  setShowRejectModal: Dispatch<SetStateAction<boolean>>;
  confirmReject: () => Promise<void>;
  actionLoading: boolean;
}

/** Fenêtre de rejet du litige. */
export default function DisputeRejectModal({
  showRejectModal,
  pendingActionId,
  resolveNotes,
  setResolveNotes,
  setShowRejectModal,
  confirmReject,
  actionLoading,
}: DisputeRejectModalProps) {
  // Identifiants du titre (nom de la fenêtre) et de la consigne (nom du champ).
  const uid = useId();
  return (
    <>
      {showRejectModal && (
        <Modal
          open
          bare
          labelledBy={`${uid}-titre`}
          onClose={() => setShowRejectModal(false)}
          closeDisabled={actionLoading}
          size="md"
          layer="over"
          panelClassName="dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-700"
        >
          <div className="p-6">
            <h3
              id={`${uid}-titre`}
              className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white mb-2"
            >
              Rejeter le litige #{pendingActionId}
            </h3>
            <p
              id={`${uid}-consigne`}
              className="text-sm text-neutral-500 dark:text-neutral-400 mb-4"
            >
              Indiquez la raison du rejet. Les deux parties seront notifiées.
            </p>
            <textarea
              aria-labelledby={`${uid}-consigne`}
              value={resolveNotes}
              onChange={(e) => setResolveNotes(e.target.value)}
              placeholder="Raison du rejet (min. 10 caractères)..."
              rows={3}
              className="w-full border border-neutral-200 dark:border-neutral-600 rounded-xl px-4 py-3 text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-transparent resize-none"
            />
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => setShowRejectModal(false)}
                className="flex-1 bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 py-2.5 rounded-xl font-medium hover:bg-neutral-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={confirmReject}
                disabled={resolveNotes.trim().length < 10 || actionLoading}
                className="flex-1 bg-error-600 text-white py-2.5 rounded-xl font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                Confirmer le rejet
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
