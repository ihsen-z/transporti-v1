import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import type React from "react";
import { type AdminJob } from "@/lib/services/types";
import { cancelJob, forceJobStatus } from "@/lib/services/admin";

interface useAdminJobActionsOptions {
  setTargetJob: Dispatch<SetStateAction<AdminJob | null>>;
  setActionReason: Dispatch<SetStateAction<string>>;
  setShowCancelModal: Dispatch<SetStateAction<boolean>>;
  setNewStatus: Dispatch<SetStateAction<string>>;
  setShowForceModal: Dispatch<SetStateAction<boolean>>;
  targetJob: AdminJob | null;
  actionReason: string;
  setActionLoading: Dispatch<SetStateAction<boolean>>;
  showFeedback: (type: "success" | "error", message: string) => void;
  refetch: () => Promise<void>;
  newStatus: string;
}

/** Annulation et changement de statut forcé d'un transport. */
export function useAdminJobActions({
  setTargetJob,
  setActionReason,
  setShowCancelModal,
  setNewStatus,
  setShowForceModal,
  targetJob,
  actionReason,
  setActionLoading,
  showFeedback,
  refetch,
  newStatus,
}: useAdminJobActionsOptions) {
  /* ---- Action handlers ---- */
  const openCancelModal = (job: AdminJob, e: React.MouseEvent) => {
    e.stopPropagation();
    setTargetJob(job);
    setActionReason("");
    setShowCancelModal(true);
  };

  const openForceModal = (job: AdminJob, e: React.MouseEvent) => {
    e.stopPropagation();
    setTargetJob(job);
    setActionReason("");
    setNewStatus("");
    setShowForceModal(true);
  };

  const confirmCancel = async () => {
    if (!targetJob || !actionReason.trim()) return;
    setActionLoading(true);
    try {
      await cancelJob(targetJob.id, actionReason);
      showFeedback("success", `Job #${targetJob.id} annulé avec succès.`);
      setShowCancelModal(false);
      refetch();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      showFeedback("error", `Échec: ${msg}`);
    } finally {
      setActionLoading(false);
    }
  };

  const confirmForceStatus = async () => {
    if (!targetJob || !actionReason.trim() || !newStatus) return;
    setActionLoading(true);
    try {
      await forceJobStatus(targetJob.id, newStatus, actionReason);
      showFeedback(
        "success",
        `Job #${targetJob.id} — statut changé en ${newStatus}.`,
      );
      setShowForceModal(false);
      refetch();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      showFeedback("error", `Échec: ${msg}`);
    } finally {
      setActionLoading(false);
    }
  };

  return { openCancelModal, openForceModal, confirmCancel, confirmForceStatus };
}
