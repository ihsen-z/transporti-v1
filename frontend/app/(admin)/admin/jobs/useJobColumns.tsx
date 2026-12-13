"use client";

import type { AdminTranslationKeys } from "@/lib/i18n/useAppI18n";
import type React from "react";
import Link from "next/link";
import { ArrowUpRight, MessageSquare, Ban, RefreshCw } from "lucide-react";
import { JobStatusBadge } from "@/components/admin/StatusBadge";
import { formatCurrency, formatDate } from "@/lib/format";
import { type AdminJob } from "@/lib/services/types";
import type { SortKey } from "./adminJobsTypes";

interface useJobColumnsOptions {
  t: AdminTranslationKeys;
  handleSort: (key: SortKey) => void;
  SortIcon: ({ colKey }: { colKey: SortKey }) => JSX.Element;
  openCancelModal: (job: AdminJob, e: React.MouseEvent) => void;
  openForceModal: (job: AdminJob, e: React.MouseEvent) => void;
}

/** Colonnes du tableau des transports. */
export function useJobColumns({
  t,
  handleSort,
  SortIcon,
  openCancelModal,
  openForceModal,
}: useJobColumnsOptions) {
  /* ---- Column definitions ---- */
  const columns = [
    {
      key: "id",
      header: "ID",
      width: "w-16",
      render: (job: AdminJob) => (
        <span className="font-mono text-neutral-500 text-xs">#{job.id}</span>
      ),
    },
    {
      key: "title",
      header: t.jobs.titleCol,
      render: (job: AdminJob) => (
        <div>
          <p className="font-medium text-neutral-900 truncate max-w-[220px]">
            {job.title || `Job #${job.id}`}
          </p>
          <p className="text-xs text-neutral-500">
            {job.cityFrom || job.pickup?.split(",")[0] || "-"} →{" "}
            {job.cityTo || job.delivery?.split(",")[0] || "-"}
          </p>
        </div>
      ),
    },
    {
      key: "clientName",
      header: t.jobs.client,
      render: (job: AdminJob) => (
        <div>
          <p className="font-medium text-neutral-700">
            {job.clientName || "-"}
          </p>
          <p className="text-xs text-neutral-400">{job.clientEmail || ""}</p>
        </div>
      ),
    },
    {
      key: "transporterName",
      header: t.jobs.transporter,
      render: (job: AdminJob) =>
        job.transporterName ? (
          <div>
            <p className="font-medium text-neutral-700">
              {job.transporterName}
            </p>
            <p className="text-xs text-neutral-400">
              {job.transporterEmail || ""}
            </p>
          </div>
        ) : (
          <span className="text-neutral-400 italic text-sm">
            {t.jobs.unassigned}
          </span>
        ),
    },
    {
      key: "status",
      header: (
        <button
          onClick={() => handleSort("status")}
          className="flex items-center cursor-pointer hover:text-brand-600 transition-colors"
        >
          {t.jobs.status} <SortIcon colKey="status" />
        </button>
      ),
      render: (job: AdminJob) => <JobStatusBadge status={job.status} />,
    },
    {
      key: "offersCount",
      header: t.jobs.offers,
      width: "w-20",
      render: (job: AdminJob) => {
        const count = job.offersCount ?? 0;
        return (
          <div className="flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-neutral-400" />
            <span
              className={`font-medium text-sm ${count > 0 ? "text-brand-600" : "text-neutral-400"}`}
            >
              {count}
            </span>
          </div>
        );
      },
    },
    {
      key: "price",
      header: (
        <button
          onClick={() => handleSort("price")}
          className="flex items-center cursor-pointer hover:text-brand-600 transition-colors"
        >
          {t.jobs.amount} <SortIcon colKey="price" />
        </button>
      ),
      render: (job: AdminJob) => (
        <span className="font-semibold text-neutral-900">
          {formatCurrency(job.price || 0)}
        </span>
      ),
    },
    {
      key: "created_at",
      header: (
        <button
          onClick={() => handleSort("created_at")}
          className="flex items-center cursor-pointer hover:text-brand-600 transition-colors"
        >
          {t.jobs.date} <SortIcon colKey="created_at" />
        </button>
      ),
      render: (job: AdminJob) => (
        <span className="text-neutral-600 text-sm">
          {formatDate(job.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: t.jobs.actions,
      width: "w-32",
      render: (job: AdminJob) => (
        <div className="flex items-center gap-1">
          {/* Cancel Button — only for non-cancelled, non-completed jobs */}
          {job.status !== "CANCELLED" && job.status !== "COMPLETED" && (
            <button
              onClick={(e) => openCancelModal(job, e)}
              title="Annuler ce job"
              className="p-1.5 text-error-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"
            >
              <Ban className="w-4 h-4" />
            </button>
          )}
          {/* Force Status Button */}
          <button
            onClick={(e) => openForceModal(job, e)}
            title="Changer le statut"
            className="p-1.5 text-warning-400 hover:text-warning-600 hover:bg-warning-50 rounded-lg transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          {/* Detail Link */}
          <Link
            href={`/admin/jobs/${job.id}`}
            className="p-1.5 text-neutral-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors inline-flex"
            onClick={(e) => e.stopPropagation()}
          >
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      ),
    },
  ];

  return columns;
}
