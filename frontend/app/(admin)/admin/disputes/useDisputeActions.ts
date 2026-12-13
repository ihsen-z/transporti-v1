import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import {
  investigateDispute,
  resolveDispute,
  rejectDispute,
  type BackendDispute,
  type DisputeResolutionOutcome,
} from "@/lib/services/admin";

interface useDisputeActionsOptions {
  setActionLoading: Dispatch<SetStateAction<boolean>>;
  showFeedback: (type: "success" | "error", message: string) => void;
  refetch: () => void;
  setSelectedDispute: Dispatch<SetStateAction<BackendDispute | null>>;
  setPendingActionId: Dispatch<SetStateAction<number | null>>;
  setResolveNotes: Dispatch<SetStateAction<string>>;
  setResolveOutcome: Dispatch<SetStateAction<DisputeResolutionOutcome>>;
  setRefundAmount: Dispatch<SetStateAction<string>>;
  setShowResolveModal: Dispatch<SetStateAction<boolean>>;
  pendingActionId: number | null;
  resolveNotes: string;
  refundAmount: string;
  resolveOutcome: DisputeResolutionOutcome;
  setShowRejectModal: Dispatch<SetStateAction<boolean>>;
}

/** Traitement d'un litige : instruction, résolution, rejet. */
export function useDisputeActions({
  setActionLoading,
  showFeedback,
  refetch,
  setSelectedDispute,
  setPendingActionId,
  setResolveNotes,
  setResolveOutcome,
  setRefundAmount,
  setShowResolveModal,
  pendingActionId,
  resolveNotes,
  refundAmount,
  resolveOutcome,
  setShowRejectModal,
}: useDisputeActionsOptions) {
  const handleInvestigate = async (id: number) => {
    setActionLoading(true);
    try {
      await investigateDispute(id);
      showFeedback("success", `Investigation ouverte sur le litige #${id}`);
      refetch();
      setSelectedDispute(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      showFeedback("error", `Échec: ${msg}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleResolve = (id: number) => {
    setPendingActionId(id);
    setResolveNotes("");
    setResolveOutcome("NONE");
    setRefundAmount("");
    setShowResolveModal(true);
  };

  const confirmResolve = async () => {
    if (!pendingActionId || !resolveNotes.trim()) return;
    // SPLIT requires a positive refund amount for the client's share.
    const parsedRefund = parseFloat(refundAmount);
    if (
      resolveOutcome === "SPLIT" &&
      (!refundAmount || isNaN(parsedRefund) || parsedRefund <= 0)
    ) {
      showFeedback("error", "Le partage exige un montant client valide (> 0).");
      return;
    }
    setActionLoading(true);
    try {
      await resolveDispute(
        pendingActionId,
        resolveNotes,
        resolveOutcome,
        resolveOutcome === "SPLIT" ? parsedRefund : undefined,
      );
      showFeedback("success", `Litige #${pendingActionId} résolu`);
      setShowResolveModal(false);
      setSelectedDispute(null);
      refetch();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      showFeedback("error", `Échec: ${msg}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = (id: number) => {
    setPendingActionId(id);
    setResolveNotes("");
    setShowRejectModal(true);
  };

  const confirmReject = async () => {
    if (!pendingActionId || !resolveNotes.trim()) return;
    setActionLoading(true);
    try {
      await rejectDispute(pendingActionId, resolveNotes);
      showFeedback("success", `Litige #${pendingActionId} rejeté`);
      setShowRejectModal(false);
      setSelectedDispute(null);
      refetch();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      showFeedback("error", `Échec: ${msg}`);
    } finally {
      setActionLoading(false);
    }
  };

  return {
    handleInvestigate,
    handleResolve,
    handleReject,
    confirmResolve,
    confirmReject,
  };
}
