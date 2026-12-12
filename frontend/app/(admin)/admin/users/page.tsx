"use client";

import { useState, useCallback, useEffect } from "react";
import DataTable from "@/components/admin/DataTable";
import Pagination from "@/components/admin/Pagination";
import {
  UserStatusBadge,
  RoleBadge,
  TrustBadge,
} from "@/components/admin/StatusBadge";
import { formatDate, formatCurrency } from "@/lib/format";
import { type AdminUser } from "@/lib/services/types";
import {
  suspendUser,
  activateUser,
  resetUserPassword,
} from "@/lib/services/admin";
import {
  Search,
  Ban,
  CheckCircle,
  KeyRound,
  X,
  ShieldAlert,
  Download,
  Loader2,
  CheckSquare,
  Square,
  MinusSquare,
} from "lucide-react";
import { ApiError, getErrorMessage } from "@/lib/api/client";
import { config as apiConfig } from "@/lib/config";
import { getAdminUsersPage } from "@/lib/services/admin";
import { useI18n } from "@/lib/i18n/useAppI18n";
import { ActionModal, type ModalAction } from "./ActionModal";
import { ResultBanner } from "./ResultBanner";
import { UserDetailDrawer } from "./UserDetailDrawer";

type RoleFilter = "ALL" | "CLIENT" | "TRANSPORTER";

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
  const [allUsers, setAllUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page_ = await getAdminUsersPage<AdminUser>({
        page,
        pageSize: PAGE_SIZE,
        role: filter !== "ALL" ? filter : undefined,
        search: searchQuery.trim() || undefined,
      });
      setAllUsers(page_.items);
      setTotalPages(page_.totalPages);
      setTotalCount(page_.count);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Erreur de chargement"));
    } finally {
      setLoading(false);
    }
  }, [page, filter, searchQuery]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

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

  const columns = [
    {
      key: "select",
      header: (
        <button
          onClick={(e: React.MouseEvent) => {
            e.stopPropagation();
            toggleSelectAll();
          }}
          className="p-0.5 text-neutral-400 hover:text-brand-600 transition-colors"
          title={
            selectedIds.size === filteredUsers.length
              ? "Tout désélectionner"
              : "Tout sélectionner"
          }
        >
          {selectedIds.size === 0 ? (
            <Square className="w-4 h-4" />
          ) : selectedIds.size === filteredUsers.length ? (
            <CheckSquare className="w-4 h-4 text-brand-600" />
          ) : (
            <MinusSquare className="w-4 h-4 text-brand-600" />
          )}
        </button>
      ),
      width: "w-10",
      render: (user: AdminUser) => (
        <button
          onClick={(e: React.MouseEvent) => {
            e.stopPropagation();
            toggleSelect(user.id);
          }}
          className="p-0.5 text-neutral-300 hover:text-brand-600 transition-colors"
        >
          {selectedIds.has(user.id) ? (
            <CheckSquare className="w-4 h-4 text-brand-600" />
          ) : (
            <Square className="w-4 h-4" />
          )}
        </button>
      ),
    },
    {
      key: "id",
      header: "ID",
      width: "w-16",
      render: (user: AdminUser) => (
        <span className="font-mono text-neutral-500">#{user.id}</span>
      ),
    },
    {
      key: "name",
      header: t.users.user,
      render: (user: AdminUser) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center text-sm font-semibold">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setDetailUserId(user.id);
              }}
              className="font-medium text-neutral-900 hover:text-brand-600 hover:underline transition-colors text-start"
            >
              {user.name}
            </button>
            <p className="text-xs text-neutral-500">{user.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: t.users.role,
      render: (user: AdminUser) => <RoleBadge role={user.role} />,
    },
    {
      key: "status",
      header: t.jobs.status,
      render: (user: AdminUser) => <UserStatusBadge status={user.status} />,
    },
    {
      key: "trust",
      header: t.users.trust,
      render: (user: AdminUser) => (
        <TrustBadge level={user.trustLevel} score={user.trustScore} />
      ),
    },
    {
      key: "jobs",
      header: t.users.jobsCol,
      render: (user: AdminUser) => (
        <div className="text-sm">
          <span className="whitespace-nowrap">
            <span className="font-semibold text-neutral-700">
              {user.jobsCompleted}
            </span>
            <span className="text-neutral-400"> {t.users.ended}</span>
          </span>
          {user.jobsActive > 0 && (
            <span className="text-brand-600 ms-2 whitespace-nowrap">
              ({user.jobsActive} {t.users.activeJobs})
            </span>
          )}
        </div>
      ),
    },
    {
      key: "financial",
      header: t.users.finances,
      render: (user: AdminUser) => (
        <span className="text-sm font-medium text-neutral-700">
          <span className="whitespace-nowrap">
            {user.role === "CLIENT"
              ? formatCurrency(user.totalSpent || 0)
              : formatCurrency(user.totalEarned || 0)}
          </span>
          <span className="text-xs text-neutral-400 ms-1 whitespace-nowrap">
            {user.role === "CLIENT" ? t.users.spent : t.users.earned}
          </span>
        </span>
      ),
    },
    {
      key: "createdAt",
      header: t.users.registration,
      render: (user: AdminUser) => (
        <span className="text-sm text-neutral-500">
          {formatDate(user.createdAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: t.users.actions,
      width: "w-40",
      render: (user: AdminUser) => (
        <div className="flex items-center gap-1">
          {user.status === "SUSPENDED" ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                openAction("activate", user);
              }}
              className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
              title="Réactiver"
            >
              <CheckCircle className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation();
                openAction("suspend", user);
              }}
              className="p-2 text-error-500 hover:bg-error-50 rounded-lg transition-colors"
              title="Suspendre"
            >
              <Ban className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              openAction("resetPassword", user);
            }}
            className="p-2 text-warning-500 hover:bg-warning-50 rounded-lg transition-colors"
            title="Réinitialiser le mot de passe"
          >
            <KeyRound className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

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
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {roleTabs.map((tab) => {
                const isActive = filter === tab.value;
                const count =
                  tab.value === "ALL"
                    ? totalCount
                    : allUsers.filter((u) => u.role === tab.value).length;

                return (
                  <button
                    key={tab.value}
                    onClick={() => handleFilterChange(tab.value)}
                    className={`
                      px-4 py-2 rounded-lg text-sm font-medium transition-all
                      ${
                        isActive
                          ? "bg-brand-600 text-white shadow-sm"
                          : "bg-surface dark:bg-[#1e293b] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-600"
                      }
                    `}
                  >
                    {tab.label}
                    <span
                      className={`ms-2 px-1.5 py-0.5 rounded text-xs ${isActive ? "bg-white/20" : "bg-neutral-100 dark:bg-neutral-700"}`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Bar (R3) */}
            <div className="relative w-full sm:w-80">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={t.users.searchPlaceholder}
                className="w-full ps-10 pe-4 py-2.5 bg-surface dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-600 rounded-xl text-sm text-neutral-900 dark:text-neutral-200 placeholder:text-neutral-400 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => handleSearchChange("")}
                  className="absolute end-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-neutral-100 rounded"
                >
                  <X className="w-3.5 h-3.5 text-neutral-400" />
                </button>
              )}
            </div>
          </div>

          {/* Stats Bar */}
          <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
            <div className="flex flex-wrap gap-6 text-sm">
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  {t.users.displayed}:
                </span>
                <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
                  {filteredUsers.length}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  {t.users.activeCount}:
                </span>
                <span className="ms-2 font-semibold text-green-600">
                  {activeUsers}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  {t.users.suspended}:
                </span>
                <span className="ms-2 font-semibold text-error-600">
                  {suspendedUsers}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  {t.users.avgTrust}:
                </span>
                <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
                  {avgTrustScore}/100
                </span>
              </div>
            </div>
          </div>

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
          {selectedIds.size > 0 && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-5 py-3 bg-surface dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-700 rounded-2xl shadow-2xl">
              <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                {selectedIds.size} sélectionné{selectedIds.size > 1 ? "s" : ""}
              </span>
              <div className="w-px h-6 bg-neutral-200 dark:bg-neutral-700" />
              <button
                onClick={() => handleBulkAction("suspend")}
                disabled={bulkLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-error-50 dark:bg-red-900/20 text-error-700 dark:text-error-400 rounded-lg text-sm font-medium hover:bg-error-100 dark:hover:bg-red-900/40 transition-colors disabled:opacity-50"
              >
                {bulkLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Ban className="w-3.5 h-3.5" />
                )}
                Suspendre
              </button>
              <button
                onClick={() => handleBulkAction("activate")}
                disabled={bulkLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-lg text-sm font-medium hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors disabled:opacity-50"
              >
                {bulkLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle className="w-3.5 h-3.5" />
                )}
                Activer
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
                title="Annuler la sélection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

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
