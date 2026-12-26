"use client";

import { useId } from "react";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Loader2, AlertCircle, Unlock, RotateCcw, X } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { type AdminPayment } from "@/lib/services/types";
import { Modal } from "@/components/ui/Modal";
import { useI18n } from "@/lib/i18n/useAppI18n";

interface EscrowActionModalProps {
  escrowModal: {
    open: boolean;
    type: "release" | "refund";
    payment: AdminPayment | null;
  };
  closeEscrowModal: () => void;
  escrowReason: string;
  setEscrowReason: Dispatch<SetStateAction<string>>;
  escrowError: string | null;
  escrowLoading: boolean;
  handleEscrowAction: () => Promise<void>;
}

/** Fenêtre de confirmation d'une action sur un séquestre. */
export default function EscrowActionModal({
  escrowModal,
  closeEscrowModal,
  escrowReason,
  setEscrowReason,
  escrowError,
  escrowLoading,
  handleEscrowAction,
}: EscrowActionModalProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { t } = useI18n();
  return (
    <>
      {escrowModal.open && escrowModal.payment && (
        <Modal
          open
          bare
          labelledBy={`${uid}-titre`}
          onClose={closeEscrowModal}
          closeDisabled={escrowLoading}
          size="md"
          panelClassName="dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-700"
        >
          <>
            {/* Modal Header */}
            <div
              className={`px-6 py-4 ${escrowModal.type === "release" ? "bg-green-50 dark:bg-green-900/20" : "bg-error-50 dark:bg-red-900/20"}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {escrowModal.type === "release" ? (
                    <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center">
                      <Unlock className="w-5 h-5 text-green-600 dark:text-green-400" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-error-100 dark:bg-red-900/40 flex items-center justify-center">
                      <RotateCcw className="w-5 h-5 text-error-600 dark:text-error-400" />
                    </div>
                  )}
                  <div>
                    <h3
                      id={`${uid}-titre`}
                      className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white"
                    >
                      {escrowModal.type === "release"
                        ? "Libérer l'Escrow"
                        : "Rembourser l'Escrow"}
                    </h3>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                      Transaction #{escrowModal.payment.id} — Job #
                      {escrowModal.payment.jobId}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeEscrowModal}
                  disabled={escrowLoading}
                  aria-label={t.common.close}
                  className="p-1 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                >
                  <X className="w-5 h-5 text-neutral-500" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="px-6 py-5 flex flex-col gap-4">
              {/* Transaction summary */}
              <div className="bg-neutral-50 dark:bg-[#0f172a] rounded-lg p-4 flex flex-col gap-2">
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-500 dark:text-neutral-400">
                    Client
                  </span>
                  <span className="font-medium text-neutral-900 dark:text-white">
                    {escrowModal.payment.clientName}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-500 dark:text-neutral-400">
                    Transporteur
                  </span>
                  <span className="font-medium text-neutral-900 dark:text-white">
                    {escrowModal.payment.transporterName}
                  </span>
                </div>
                <div className="flex justify-between text-sm border-t border-neutral-200 dark:border-neutral-700 pt-2 mt-2">
                  <span className="text-neutral-500 dark:text-neutral-400">
                    Montant
                  </span>
                  <span className="font-bold text-lg text-neutral-900 dark:text-white">
                    {formatCurrency(escrowModal.payment.amount)}
                  </span>
                </div>
              </div>

              {/* Reason field */}
              <div>
                <label
                  htmlFor={`${uid}-raison`}
                  className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  Raison <span className="text-error-500">*</span>
                </label>
                <textarea
                  id={`${uid}-raison`}
                  value={escrowReason}
                  onChange={(e) => setEscrowReason(e.target.value)}
                  placeholder={
                    escrowModal.type === "release"
                      ? "Ex: Livraison confirmée par le client et le transporteur"
                      : "Ex: Annulation du job suite à litige résolu en faveur du client"
                  }
                  className="w-full px-3 py-2.5 border border-neutral-300 dark:border-neutral-600 rounded-lg text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors resize-none"
                  rows={3}
                />
              </div>

              {/* Error message */}
              {escrowError && (
                <div className="bg-error-50 dark:bg-red-900/20 border border-error-200 dark:border-red-800 rounded-lg p-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-error-500 flex-shrink-0" />
                  <p className="text-sm text-error-700 dark:text-red-300">
                    {escrowError}
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-neutral-200 dark:border-neutral-700 flex items-center justify-end gap-3">
              <button
                onClick={closeEscrowModal}
                disabled={escrowLoading}
                className="px-4 py-2 rounded-lg text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleEscrowAction}
                disabled={escrowLoading || !escrowReason.trim()}
                className={`px-5 py-2 rounded-lg text-sm font-semibold text-white transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                  escrowModal.type === "release"
                    ? "bg-green-600 hover:bg-green-700 dark:bg-green-600 dark:hover:bg-green-500"
                    : "bg-error-600 hover:bg-red-700 dark:bg-error-600 dark:hover:bg-error-500"
                }`}
              >
                {escrowLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                {escrowModal.type === "release"
                  ? "Confirmer la libération"
                  : "Confirmer le remboursement"}
              </button>
            </div>
          </>
        </Modal>
      )}
    </>
  );
}
