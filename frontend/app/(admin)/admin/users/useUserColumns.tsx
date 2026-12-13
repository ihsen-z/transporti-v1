"use client";

import type { AdminTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import type React from "react";
import {
  UserStatusBadge,
  RoleBadge,
  TrustBadge,
} from "@/components/admin/StatusBadge";
import { formatDate, formatCurrency } from "@/lib/format";
import { type AdminUser } from "@/lib/services/types";
import {
  Ban,
  CheckCircle,
  KeyRound,
  CheckSquare,
  Square,
  MinusSquare,
} from "lucide-react";
import { type ModalAction } from "./ActionModal";

interface useUserColumnsOptions {
  toggleSelectAll: () => void;
  selectedIds: Set<number>;
  filteredUsers: AdminUser[];
  toggleSelect: (id: number) => void;
  t: AdminTranslationKeys;
  setDetailUserId: Dispatch<SetStateAction<number | null>>;
  openAction: (action: ModalAction, user: AdminUser) => void;
}

/** Colonnes du tableau des utilisateurs. */
export function useUserColumns({
  toggleSelectAll,
  selectedIds,
  filteredUsers,
  toggleSelect,
  t,
  setDetailUserId,
  openAction,
}: useUserColumnsOptions) {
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

  return columns;
}
