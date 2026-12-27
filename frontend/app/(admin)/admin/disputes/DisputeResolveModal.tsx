"use client";

import { useId } from "react";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { type DisputeResolutionOutcome } from "@/lib/services/admin";
import { DollarSign, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface DisputeResolveModalProps {
  showResolveModal: boolean;
  pendingActionId: number | null;
  resolveNotes: string;
  setResolveNotes: Dispatch<SetStateAction<string>>;
  resolveOutcome: DisputeResolutionOutcome;
  setResolveOutcome: Dispatch<SetStateAction<DisputeResolutionOutcome>>;
  online_payment_enabled: boolean;
  refundAmount: string;
  setRefundAmount: Dispatch<SetStateAction<string>>;
  setShowResolveModal: Dispatch<SetStateAction<boolean>>;
  confirmResolve: () => Promise<void>;
  actionLoading: boolean;
}

/** Fenêtre de résolution, avec son issue financière. */
export default function DisputeResolveModal({
  showResolveModal,
  pendingActionId,
  resolveNotes,
  setResolveNotes,
  resolveOutcome,
  setResolveOutcome,
  online_payment_enabled,
  refundAmount,
  setRefundAmount,
  setShowResolveModal,
  confirmResolve,
  actionLoading,
}: DisputeResolveModalProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  return (
    <>
      {showResolveModal && (
        <Modal
          open
          bare
          labelledBy={`${uid}-titre`}
          onClose={() => setShowResolveModal(false)}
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
              Résoudre le litige #{pendingActionId}
            </h3>
            <p
              id={`${uid}-consigne`}
              className="text-sm text-neutral-500 dark:text-neutral-400 mb-4"
            >
              Décrivez la résolution. Le résultat sera enregistré dans
              l&apos;audit trail.
            </p>
            <textarea
              aria-labelledby={`${uid}-consigne`}
              value={resolveNotes}
              onChange={(e) => setResolveNotes(e.target.value)}
              placeholder="Notes de résolution (min. 10 caractères)..."
              rows={3}
              className="w-full border border-neutral-200 dark:border-neutral-600 rounded-xl px-4 py-3 text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-transparent resize-none"
            />

            {/* L1 — financial outcome that drives the escrow movement */}
            <div className="mt-4">
              <label
                htmlFor={`${uid}-issue`}
                className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
              >
                Issue financière
              </label>
              <select
                id={`${uid}-issue`}
                value={resolveOutcome}
                onChange={(e) =>
                  setResolveOutcome(e.target.value as DisputeResolutionOutcome)
                }
                className="w-full border border-neutral-200 dark:border-neutral-600 rounded-xl px-4 py-2.5 text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="NONE">Aucun mouvement (note seule)</option>
                {online_payment_enabled && (
                  <>
                    <option value="REFUND_CLIENT">
                      Rembourser le client (intégral)
                    </option>
                    <option value="RELEASE_TRANSPORTER">
                      Verser au transporteur
                    </option>
                    <option value="SPLIT">
                      Partage (remboursement partiel)
                    </option>
                  </>
                )}
              </select>
              {!online_payment_enabled && (
                <p className="text-xs text-neutral-400 mt-1">
                  Le paiement se fait en espèces : Transporti ne détient aucun
                  argent, la décision ne peut donc déclencher ni remboursement
                  ni versement. Elle est consignée par la note ci-dessus.
                </p>
              )}

              {resolveOutcome === "SPLIT" && (
                <div className="mt-3">
                  <label
                    htmlFor={`${uid}-remboursement`}
                    className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                  >
                    Part remboursée au client (TND)
                  </label>
                  <input
                    id={`${uid}-remboursement`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    placeholder="Ex. 50.00"
                    className="w-full border border-neutral-200 dark:border-neutral-600 rounded-xl px-4 py-2.5 text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                  <p className="text-xs text-neutral-400 mt-1">
                    Le reste de la somme séquestrée est versé au transporteur.
                  </p>
                </div>
              )}

              {resolveOutcome !== "NONE" && (
                <p className="text-xs text-warning-600 dark:text-warning-400 mt-2 flex items-start gap-1">
                  <DollarSign className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  Cette décision déclenche un mouvement d&apos;argent réel sur
                  la mission.
                </p>
              )}
            </div>

            <div className="flex gap-3 mt-4">
              <button
                onClick={() => setShowResolveModal(false)}
                className="flex-1 bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 py-2.5 rounded-xl font-medium hover:bg-neutral-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={confirmResolve}
                disabled={resolveNotes.trim().length < 10 || actionLoading}
                className="flex-1 bg-green-600 text-white py-2.5 rounded-xl font-medium hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                Confirmer
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
