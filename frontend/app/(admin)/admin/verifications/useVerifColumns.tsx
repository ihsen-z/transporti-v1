"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import StatusBadge from "@/components/admin/StatusBadge";
import { formatTimeAgoShort } from "@/lib/format";
import { getMediaUrl } from "@/lib/imageUtils";
import { type BackendVerification } from "@/lib/services/admin";
import {
  Eye,
  CheckCircle,
  XCircle,
  FileText,
  User,
  FolderOpen,
} from "lucide-react";
import { statusColors, statusLabels } from "./verificationTypes";

interface useVerifColumnsOptions {
  setDrawerProfileId: Dispatch<SetStateAction<number | null>>;
  handleApprove: (id: number) => Promise<void>;
  actionLoading: boolean;
  handleReject: (id: number) => void;
}

/** Colonnes du tableau des demandes de vérification. */
export function useVerifColumns({
  setDrawerProfileId,
  handleApprove,
  actionLoading,
  handleReject,
}: useVerifColumnsOptions) {
  // ── Columns: Verification Requests ──
  const verifColumns = [
    {
      key: "id",
      header: "ID",
      width: "w-16",
      render: (v: BackendVerification) => (
        <span className="font-mono text-neutral-500 dark:text-neutral-400">
          #{v.id}
        </span>
      ),
    },
    {
      key: "transporter",
      header: "Transporteur",
      render: (v: BackendVerification) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
            <User className="w-4 h-4 text-blue-700" />
          </div>
          <div>
            <p className="font-medium text-neutral-900 dark:text-white">
              {v.transporterName}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {v.transporterEmail}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "documentType",
      header: "Document",
      render: (v: BackendVerification) => (
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-neutral-400 dark:text-neutral-500" />
          <span className="text-sm">{v.documentType}</span>
        </div>
      ),
    },
    {
      key: "status",
      header: "Statut",
      render: (v: BackendVerification) => (
        <StatusBadge
          status={statusLabels[v.status] || v.status}
          colorClass={
            statusColors[v.status] || "bg-neutral-100 text-neutral-600"
          }
        />
      ),
    },
    {
      key: "trustScore",
      header: "Confiance",
      render: (v: BackendVerification) => (
        <span
          className={`text-sm font-semibold ${
            v.trustScore >= 80
              ? "text-green-600"
              : v.trustScore >= 50
                ? "text-orange-600"
                : "text-error-600"
          }`}
        >
          {v.trustScore}/100
        </span>
      ),
    },
    {
      key: "submittedAt",
      header: "Soumis",
      render: (v: BackendVerification) => (
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          {v.submittedAt ? formatTimeAgoShort(v.submittedAt) : "-"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (v: BackendVerification) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setDrawerProfileId(v.profileId)}
            title={
              v.documentCount > 0
                ? `Voir les ${v.documentCount} documents`
                : "Voir les documents"
            }
            className={`p-1.5 rounded-lg transition-colors flex items-center gap-1 ${
              v.documentCount > 0
                ? "bg-blue-100 text-blue-700 hover:bg-blue-200"
                : "bg-neutral-50 text-neutral-400 hover:bg-neutral-100"
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            {v.documentCount > 0 && (
              <span className="text-xs font-medium">{v.documentCount}</span>
            )}
          </button>
          {v.documentUrl && (
            <a
              href={getMediaUrl(v.documentUrl)}
              target="_blank"
              rel="noopener noreferrer"
              title="Voir le document"
              className="p-1.5 rounded-lg bg-neutral-100 text-neutral-600 hover:bg-neutral-200 transition-colors"
            >
              <Eye className="w-4 h-4" />
            </a>
          )}
          {v.status === "PENDING_REVIEW" && (
            <>
              <button
                onClick={() => handleApprove(v.id)}
                disabled={actionLoading}
                title="Approuver"
                className="p-1.5 rounded-lg bg-green-100 text-green-600 hover:bg-green-200 transition-colors disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleReject(v.id)}
                disabled={actionLoading}
                title="Rejeter"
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

  return verifColumns;
}
