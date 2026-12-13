"use client";

import { useState } from "react";
import DataTable from "@/components/admin/DataTable";
import Pagination from "@/components/admin/Pagination";

import { X, ShieldAlert, Download } from "lucide-react";

import { config as apiConfig } from "@/lib/config";

import { useI18n } from "@/lib/i18n/useAppI18n";
import { ActionModal } from "./ActionModal";
import { ResultBanner } from "./ResultBanner";
import { UserDetailDrawer } from "./UserDetailDrawer";
import type { RoleFilter } from "./adminUsersTypes";
import { useAdminUsersList } from "./useAdminUsersList";
import { useAdminUserActions } from "./useAdminUserActions";
import { useUserColumns } from "./useUserColumns";
import UsersFilterBar from "./UsersFilterBar";
import UsersStatsBar from "./UsersStatsBar";
import UsersBulkActionBar from "./UsersBulkActionBar";

/* -------------------------------------------------------------------------- */
/*  Main Page                                                                  */
/* -------------------------------------------------------------------------- */

export default function AdminUsersPage() {
  const [filter, setFilter] = useState<RoleFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const PAGE_SIZE = 25;
  const { t } = useI18n();

  // Server-side paginated fetch
  const { fetchUsers, allUsers, loading, error } = useAdminUsersList({
    page,
    PAGE_SIZE,
    filter,
    searchQuery,
    setTotalPages,
    setTotalCount,
  });

  // Reset page on filter/search change
  const handleFilterChange = (newFilter: RoleFilter) => {
    setFilter(newFilter);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  const refetch = fetchUsers;

  const roleTabs: { value: RoleFilter; label: string }[] = [
    { value: "ALL", label: t.users.all },
    { value: "CLIENT", label: t.users.clients },
    { value: "TRANSPORTER", label: t.users.transporters },
  ];

  // Use the server-filtered data directly (no client-side filtering needed)
  const filteredUsers = allUsers;

  // Action state
  const {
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
  } = useAdminUserActions({ filteredUsers, refetch });

  const columns = useUserColumns({
    toggleSelectAll,
    selectedIds,
    filteredUsers,
    toggleSelect,
    t,
    setDetailUserId,
    openAction,
  });

  // Stats calculations
  const activeUsers = filteredUsers.filter((u) => u.status === "ACTIVE").length;
  const suspendedUsers = filteredUsers.filter(
    (u) => u.status === "SUSPENDED",
  ).length;
  const avgTrustScore =
    filteredUsers.length > 0
      ? Math.round(
          filteredUsers.reduce((sum, u) => sum + u.trustScore, 0) /
            filteredUsers.length,
        )
      : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[21px] font-extrabold tracking-heading text-ink-900 dark:text-white">
            {t.users.title}
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400">
            {t.users.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Export Button R6 */}
          <button
            onClick={async () => {
              try {
                const { getAccessToken } =
                  await import("@/lib/api/tokenManager");
                const token = getAccessToken();
                if (!token) {
                  alert("Session expirée. Veuillez vous reconnecter.");
                  return;
                }
                // Adresse d'API commune (lib/config.ts), jamais recopiée ici.
                const res = await fetch(
                  `${apiConfig.API_BASE_URL}/api/admin/users/export/`,
                  { headers: { Authorization: `Bearer ${token}` } },
                );
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const blob = await res.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "transporti_users.csv";
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.URL.revokeObjectURL(url);
              } catch (err) {
                alert("Erreur lors de l'export CSV.");
                console.error(err);
              }
            }}
            className="flex items-center gap-2 px-4 py-2 bg-surface dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-600 rounded-xl text-sm font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            {t.users.exportCsv}
          </button>
        </div>
      </div>

      {/* Result / Error Banners */}
      {resultBanner && (
        <ResultBanner
          message={resultBanner.message}
          tempPassword={resultBanner.tempPassword}
          onClose={() => setResultBanner(null)}
        />
      )}
      {errorBanner && (
        <div className="bg-error-50 border border-error-200 rounded-xl p-4 flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 text-error-500 flex-shrink-0" />
          <p className="text-sm text-error-700 flex-1">{errorBanner}</p>
          <button
            onClick={() => setErrorBanner(null)}
            className="p-1 hover:bg-error-100 rounded"
          >
            <X className="w-4 h-4 text-error-400" />
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-12 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto mb-4" />
          <p className="text-neutral-500 dark:text-neutral-400">
            {t.users.loading}
          </p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-error-50 border border-error-200 rounded-xl p-4 text-error-700 text-sm">
          Erreur de chargement: {error?.message}
        </div>
      )}

      {!loading && (
        <>
          {/* Filter Bar: Role Tabs + Search (R3) */}
          <UsersFilterBar
            roleTabs={roleTabs}
            filter={filter}
            totalCount={totalCount}
            allUsers={allUsers}
            handleFilterChange={handleFilterChange}
            searchQuery={searchQuery}
            handleSearchChange={handleSearchChange}
            t={t}
          />

          {/* Stats Bar */}
          <UsersStatsBar
            t={t}
            filteredUsers={filteredUsers}
            activeUsers={activeUsers}
            suspendedUsers={suspendedUsers}
            avgTrustScore={avgTrustScore}
          />

          {/* Users Table */}
          <DataTable
            columns={columns}
            data={filteredUsers}
            emptyMessage={
              searchQuery
                ? `Aucun utilisateur trouvé pour "${searchQuery}"`
                : "Aucun utilisateur trouvé pour ce filtre"
            }
          />

          {/* U5: Bulk Action Bar */}
          <UsersBulkActionBar
            selectedIds={selectedIds}
            handleBulkAction={handleBulkAction}
            bulkLoading={bulkLoading}
            setSelectedIds={setSelectedIds}
          />

          {/* U1: Server-side Pagination */}
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={totalCount}
            pageSize={PAGE_SIZE}
          />
        </>
      )}

      {/* Action Modal */}
      <ActionModal
        action={modalAction}
        user={selectedUser}
        reason={actionReason}
        onReasonChange={setActionReason}
        onConfirm={executeAction}
        onClose={() => {
          setModalAction(null);
          setSelectedUser(null);
        }}
        loading={actionLoading}
      />

      {/* R5: User Detail Drawer */}
      <UserDetailDrawer
        userId={detailUserId}
        onClose={() => setDetailUserId(null)}
        onUserUpdated={() => fetchUsers()}
      />
    </div>
  );
}
