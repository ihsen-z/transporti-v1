"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import StatusBadge from "@/components/admin/StatusBadge";
import { formatTimeAgoShort } from "@/lib/format";
import { type AdminTrustProfile } from "@/lib/services/admin";
import { User, FolderOpen } from "lucide-react";
import { profileStatusLabels } from "./verificationTypes";

interface useProfileColumnsOptions {
  setDrawerProfileId: Dispatch<SetStateAction<number | null>>;
}

/** Colonnes du tableau des profils transporteur. */
export function useProfileColumns({
  setDrawerProfileId,
}: useProfileColumnsOptions) {
  // ── Columns: Profiles ──
  const profileColumns = [
    {
      key: "id",
      header: "ID",
      width: "w-16",
      render: (p: AdminTrustProfile) => (
        <span className="font-mono text-neutral-500 dark:text-neutral-400">
          #{p.id}
        </span>
      ),
    },
    {
      key: "transporter",
      header: "Transporteur",
      render: (p: AdminTrustProfile) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-brand-600/10 dark:bg-brand-400/10 rounded-full flex items-center justify-center">
            <User className="w-4 h-4 text-brand-600" />
          </div>
          <div>
            <p className="font-medium text-neutral-900 dark:text-white">
              {p.transporterName}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {p.transporterEmail}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Statut",
      render: (p: AdminTrustProfile) => {
        const cfg = profileStatusLabels[p.verificationStatus] || {
          label: p.verificationStatus,
          color: "bg-neutral-100 text-neutral-600",
        };
        return <StatusBadge status={cfg.label} colorClass={cfg.color} />;
      },
    },
    {
      key: "documents",
      header: "Documents",
      render: (p: AdminTrustProfile) => (
        <div className="flex items-center gap-2">
          {p.documentCount > 0 ? (
            <>
              <div className="flex items-center gap-1">
                <span className="text-xs font-semibold text-green-600">
                  {p.approvedCount}
                </span>
                <span className="text-neutral-300 dark:text-neutral-600">
                  /
                </span>
                <span
                  className={`text-xs font-semibold ${p.rejectedCount > 0 ? "text-error-600" : "text-neutral-400"}`}
                >
                  {p.rejectedCount}
                </span>
                <span className="text-neutral-300 dark:text-neutral-600">
                  /
                </span>
                <span
                  className={`text-xs font-semibold ${p.pendingCount > 0 ? "text-orange-600" : "text-neutral-400"}`}
                >
                  {p.pendingCount}
                </span>
              </div>
              <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                A/R/P
              </span>
            </>
          ) : (
            <span className="text-xs text-neutral-400 dark:text-neutral-500">
              Aucun
            </span>
          )}
        </div>
      ),
    },
    {
      key: "trustScore",
      header: "Confiance",
      render: (p: AdminTrustProfile) => (
        <span
          className={`text-sm font-semibold ${
            p.trustScore >= 80
              ? "text-green-600"
              : p.trustScore >= 50
                ? "text-orange-600"
                : "text-error-600"
          }`}
        >
          {p.trustScore}/100
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Inscrit",
      render: (p: AdminTrustProfile) => (
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          {p.createdAt ? formatTimeAgoShort(p.createdAt) : "-"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (p: AdminTrustProfile) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setDrawerProfileId(p.id)}
            title={
              p.documentCount > 0
                ? `Voir les ${p.documentCount} documents`
                : "Voir les documents"
            }
            className={`p-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
              p.pendingCount > 0
                ? "bg-orange-100 text-orange-600 hover:bg-orange-200 ring-1 ring-orange-300"
                : p.documentCount > 0
                  ? "bg-blue-100 text-blue-700 hover:bg-blue-200"
                  : "bg-neutral-50 text-neutral-400 hover:bg-neutral-100"
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            {p.documentCount > 0 && (
              <span className="text-xs font-medium">{p.documentCount}</span>
            )}
          </button>
        </div>
      ),
    },
  ];

  return profileColumns;
}
