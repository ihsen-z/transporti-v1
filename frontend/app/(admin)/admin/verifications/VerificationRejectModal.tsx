"use client";

import { useId } from "react";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Modal } from "@/components/ui/Modal";

interface VerificationRejectModalProps {
  showRejectModal: boolean;
  rejectReason: string;
  setRejectReason: Dispatch<SetStateAction<string>>;
  setShowRejectModal: Dispatch<SetStateAction<boolean>>;
  confirmReject: () => Promise<void>;
  actionLoading: boolean;
}

/** Fenêtre de refus, avec le motif. */
export default function VerificationRejectModal({
  showRejectModal,
  rejectReason,
  setRejectReason,
  setShowRejectModal,
  confirmReject,
  actionLoading,
}: VerificationRejectModalProps) {
  // Identifiants du titre (nom de la fenêtre) et de la consigne (nom du champ).
  const uid = useId();
  // Même sortie que le bouton « Annuler » : le motif saisi est effacé.
  const fermer = () => {
    setShowRejectModal(false);
    setRejectReason("");
  };
  return (
    <>
      {showRejectModal && (
        <Modal
          open
          bare
          labelledBy={`${uid}-titre`}
          onClose={fermer}
          closeDisabled={actionLoading}
          size="md"
          panelClassName="dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-700"
        >
          <div className="p-6">
            <h3
              id={`${uid}-titre`}
              className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white mb-2"
            >
              Rejeter la vérification
            </h3>
            <p
              id={`${uid}-consigne`}
              className="text-sm text-neutral-500 dark:text-neutral-400 mb-4"
            >
              Indiquez la raison du rejet. Le transporteur sera notifié.
            </p>
            <textarea
              aria-labelledby={`${uid}-consigne`}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Raison du rejet..."
              rows={3}
              className="w-full border border-neutral-200 dark:border-neutral-600 rounded-xl px-4 py-3 text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-transparent resize-none"
            />
            <div className="flex gap-3 mt-4">
              <button
                type="button"
                onClick={fermer}
                className="flex-1 bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 py-2.5 rounded-xl font-medium hover:bg-neutral-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={confirmReject}
                disabled={!rejectReason.trim() || actionLoading}
                className="flex-1 bg-error-600 text-white py-2.5 rounded-xl font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading ? "En cours..." : "Confirmer le rejet"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
