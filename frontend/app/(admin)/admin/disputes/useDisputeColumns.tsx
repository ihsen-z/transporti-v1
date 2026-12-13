"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import Link from "next/link";
import StatusBadge from "@/components/admin/StatusBadge";
import { formatTimeAgoShort } from "@/lib/format";
import { type BackendDispute } from "@/lib/services/admin";
import {
  Eye,
  Search as SearchIcon,
  CheckCircle,
  XCircle,
  User,
} from "lucide-react";
import { reasonLabels, statusColors, statusLabels } from "./disputeTypes";

interface useDisputeColumnsOptions {
  setSelectedDispute: Dispatch<SetStateAction<BackendDispute | null>>;
  handleInvestigate: (id: number) => Promise<void>;
  actionLoading: boolean;
  handleResolve: (id: number) => void;
  handleReject: (id: number) => void;
}

/** Colonnes du tableau des litiges. */
export function useDisputeColumns({
  setSelectedDispute,
  handleInvestigate,
  actionLoading,
  handleResolve,
  handleReject,
}: useDisputeColumnsOptions) {
  // ─── Columns ──────────────────────────────────────────────

  const columns = [
    {
      key: "id",
      header: "ID",
      width: "w-16",
      render: (d: BackendDispute) => (
        <span className="font-mono text-neutral-500">#{d.id}</span>
      ),
    },
    {
      key: "job",
      header: "Mission",
      render: (d: BackendDispute) => (
        <div>
          <p className="font-medium text-neutral-900 dark:text-white text-sm">
            {reasonLabels[d.reason] || d.reason}
          </p>
          <p className="text-xs text-neutral-400">
            <Link
              href={`/admin/jobs/${d.job_summary?.id || d.job}`}
              className="hover:text-brand-600 dark:hover:text-brand-400 underline transition-colors"
            >
              Job #{d.job_summary?.id || d.job}
            </Link>
          </p>
        </div>
      ),
    },
    {
      key: "openedBy",
      header: "Ouvert par",
      render: (d: BackendDispute) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full flex items-center justify-center bg-brand-600/10">
            <User className="w-4 h-4 text-brand-600" />
          </div>
          <div>
            <p className="text-sm font-medium text-neutral-900 dark:text-white">
              {d.opened_by_name}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Statut",
      render: (d: BackendDispute) => (
        <StatusBadge
          status={statusLabels[d.status] || d.status}
          colorClass={
            statusColors[d.status] || "bg-neutral-100 text-neutral-600"
          }
        />
      ),
    },
    {
      key: "createdAt",
      header: "Ouvert",
      render: (d: BackendDispute) => (
        <span className="text-sm text-neutral-500">
          {formatTimeAgoShort(d.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (d: BackendDispute) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedDispute(d)}
            title="Voir détails"
            className="p-1.5 rounded-lg bg-neutral-100 text-neutral-600 hover:bg-neutral-200 transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          {d.status === "OPEN" && (
            <button
              onClick={() => handleInvestigate(d.id)}
              title="Investiguer"
              disabled={actionLoading}
              className="p-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-brand-600/20 transition-colors disabled:opacity-50"
            >
              <SearchIcon className="w-4 h-4" />
            </button>
          )}
          {(d.status === "OPEN" || d.status === "INVESTIGATING") && (
            <>
              <button
                onClick={() => handleResolve(d.id)}
                title="Résoudre"
                disabled={actionLoading}
                className="p-1.5 rounded-lg bg-green-100 text-green-600 hover:bg-green-200 transition-colors disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleReject(d.id)}
                title="Rejeter"
                disabled={actionLoading}
                className="p-1.5 rounded-lg bg-error-100 text-error-600 hover:bg-red-200 transition-colors disabled:opacity-50"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return columns;
}
