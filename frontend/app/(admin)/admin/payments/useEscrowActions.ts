import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { type AdminPayment } from "@/lib/services/types";
import { releaseEscrow, refundEscrow } from "@/lib/services/admin";

interface useEscrowActionsOptions {
  setEscrowModal: Dispatch<
    SetStateAction<{
      open: boolean;
      type: "release" | "refund";
      payment: AdminPayment | null;
    }>
  >;
  setEscrowReason: Dispatch<SetStateAction<string>>;
  setEscrowSuccess: Dispatch<SetStateAction<string | null>>;
  setEscrowError: Dispatch<SetStateAction<string | null>>;
  escrowModal: {
    open: boolean;
    type: "release" | "refund";
    payment: AdminPayment | null;
  };
  escrowReason: string;
  setEscrowLoading: Dispatch<SetStateAction<boolean>>;
  refetchPayments: () => void;
}

/** Libération ou remboursement manuel d'un séquestre. */
export function useEscrowActions({
  setEscrowModal,
  setEscrowReason,
  setEscrowSuccess,
  setEscrowError,
  escrowModal,
  escrowReason,
  setEscrowLoading,
  refetchPayments,
}: useEscrowActionsOptions) {
  // --- Escrow action handlers ---
  const openEscrowModal = (
    type: "release" | "refund",
    payment: AdminPayment,
  ) => {
    setEscrowModal({ open: true, type, payment });
    setEscrowReason("");
    setEscrowSuccess(null);
    setEscrowError(null);
  };

  const closeEscrowModal = () => {
    setEscrowModal({ open: false, type: "release", payment: null });
    setEscrowReason("");
    setEscrowSuccess(null);
    setEscrowError(null);
  };

  const handleEscrowAction = async () => {
    if (!escrowModal.payment || !escrowReason.trim()) return;
    setEscrowLoading(true);
    setEscrowError(null);
    try {
      const action =
        escrowModal.type === "release" ? releaseEscrow : refundEscrow;
      const result = await action(escrowModal.payment.id, escrowReason.trim());
      setEscrowSuccess(
        result.message ||
          (escrowModal.type === "release"
            ? "Escrow libéré avec succès"
            : "Escrow remboursé avec succès"),
      );
      refetchPayments();
      setTimeout(() => closeEscrowModal(), 1800);
    } catch (err: unknown) {
      setEscrowError(
        (err instanceof Error ? err.message : undefined) ||
          "Une erreur est survenue",
      );
    } finally {
      setEscrowLoading(false);
    }
  };

  return { openEscrowModal, closeEscrowModal, handleEscrowAction };
}
