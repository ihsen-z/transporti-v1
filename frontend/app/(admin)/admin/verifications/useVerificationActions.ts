import type { useToast } from "@/components/ui/Toast";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { getApiErrorReason } from "@/lib/api/client";
import { approveVerification, rejectVerification } from "@/lib/services/admin";

interface useVerificationActionsOptions {
  setActionLoading: Dispatch<SetStateAction<boolean>>;
  refetchVerifications: () => void;
  showToast: ReturnType<typeof useToast>["showToast"];
  setSelectedId: Dispatch<SetStateAction<number | null>>;
  setShowRejectModal: Dispatch<SetStateAction<boolean>>;
  selectedId: number | null;
  rejectReason: string;
  setRejectReason: Dispatch<SetStateAction<string>>;
}

/** Validation et refus d'une demande de vérification. */
export function useVerificationActions({
  setActionLoading,
  refetchVerifications,
  showToast,
  setSelectedId,
  setShowRejectModal,
  selectedId,
  rejectReason,
  setRejectReason,
}: useVerificationActionsOptions) {
  // ── Verification request handlers ──
  const handleApprove = async (id: number) => {
    setActionLoading(true);
    try {
      await approveVerification(id);
      refetchVerifications();
    } catch (err) {
      showToast(
        "error",
        getApiErrorReason(err) ??
          `Erreur: ${err instanceof Error ? err.message : "Erreur inconnue"}`,
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = (id: number) => {
    setSelectedId(id);
    setShowRejectModal(true);
  };

  const confirmReject = async () => {
    if (!selectedId || !rejectReason.trim()) return;
    setActionLoading(true);
    try {
      await rejectVerification(selectedId, rejectReason);
      refetchVerifications();
    } catch (err) {
      showToast(
        "error",
        getApiErrorReason(err) ??
          `Erreur: ${err instanceof Error ? err.message : "Erreur inconnue"}`,
      );
    } finally {
      setActionLoading(false);
      setShowRejectModal(false);
      setRejectReason("");
      setSelectedId(null);
    }
  };

  return { handleApprove, handleReject, confirmReject };
}
