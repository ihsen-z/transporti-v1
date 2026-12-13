import { useState, useCallback } from "react";
import { type AdminUser } from "@/lib/services/types";
import {
  suspendUser,
  activateUser,
  resetUserPassword,
} from "@/lib/services/admin";
import { ApiError, getErrorMessage } from "@/lib/api/client";
import { type ModalAction } from "./ActionModal";

interface useAdminUserActionsOptions {
  filteredUsers: AdminUser[];
  refetch: () => Promise<void>;
}

/** Actions de l'administrateur sur un ou plusieurs comptes : suspendre, réactiver, réinitialiser. */
export function useAdminUserActions({
  filteredUsers,
  refetch,
}: useAdminUserActionsOptions) {
  // Action state
  const [modalAction, setModalAction] = useState<ModalAction>(null);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [resultBanner, setResultBanner] = useState<{
    message: string;
    tempPassword?: string;
  } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // R5: Detail drawer state
  const [detailUserId, setDetailUserId] = useState<number | null>(null);

  // U5: Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);

  const toggleSelect = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (selectedIds.size === filteredUsers.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredUsers.map((u) => u.id)));
    }
  }, [selectedIds.size, filteredUsers]);

  const handleBulkAction = useCallback(
    async (action: "suspend" | "activate") => {
      if (selectedIds.size === 0) return;
      setBulkLoading(true);
      let successCount = 0;
      let failCount = 0;
      for (const id of Array.from(selectedIds)) {
        try {
          if (action === "suspend") {
            await suspendUser(id, "Bulk admin action");
          } else {
            await activateUser(id);
          }
          successCount++;
        } catch {
          failCount++;
        }
      }
      setBulkLoading(false);
      setSelectedIds(new Set());
      setResultBanner({
        message: `${successCount} utilisateur(s) ${action === "suspend" ? "suspendu(s)" : "activé(s)"}${failCount > 0 ? ` — ${failCount} échec(s)` : ""}`,
      });
      refetch();
    },
    [selectedIds, refetch],
  );

  // Open action modal
  const openAction = useCallback((action: ModalAction, user: AdminUser) => {
    setSelectedUser(user);
    setModalAction(action);
    setActionReason("");
    setResultBanner(null);
    setErrorBanner(null);
  }, []);

  // Execute action
  const executeAction = useCallback(async () => {
    if (!modalAction || !selectedUser) return;
    setActionLoading(true);
    setErrorBanner(null);

    try {
      if (modalAction === "suspend") {
        const res = await suspendUser(selectedUser.id, actionReason);
        setResultBanner({ message: res.message });
      } else if (modalAction === "activate") {
        const res = await activateUser(selectedUser.id);
        setResultBanner({ message: res.message });
      } else if (modalAction === "resetPassword") {
        const res = await resetUserPassword(selectedUser.id);
        setResultBanner({
          message: res.message,
          tempPassword: res.temporaryPassword,
        });
      }
      setModalAction(null);
      setSelectedUser(null);
      // Refresh user list
      refetch();
    } catch (err: unknown) {
      const msg =
        (err instanceof ApiError && err.body?.error) ||
        getErrorMessage(err) ||
        "Une erreur est survenue.";
      setErrorBanner(msg);
      setModalAction(null);
    } finally {
      setActionLoading(false);
    }
  }, [modalAction, selectedUser, actionReason, refetch]);

  return {
    toggleSelectAll,
    selectedIds,
    toggleSelect,
    setDetailUserId,
    openAction,
    resultBanner,
    setResultBanner,
    errorBanner,
    setErrorBanner,
    handleBulkAction,
    bulkLoading,
    setSelectedIds,
    modalAction,
    selectedUser,
    actionReason,
    setActionReason,
    executeAction,
    setModalAction,
    setSelectedUser,
    actionLoading,
    detailUserId,
  };
}
