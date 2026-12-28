"use client";

import type { JobDetail } from "@/lib/types/jobs";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { formatTND } from "@/lib/format";
import { Truck, ArrowRight } from "lucide-react";
import Link from "next/link";
import { CallLink } from "./CallLink";

interface AcceptedTransporterCardProps {
  job: JobDetail;
  isCompleted: boolean;
  t: AppTranslationKeys;
}

/** Transporteur retenu, visible dès que la mission est attribuée. */
export default function AcceptedTransporterCard({
  job,
  isCompleted,
  t,
}: AcceptedTransporterCardProps) {
  return (
    <>
      {job.accepted_transporter &&
        (job.status === "MATCHED" ||
          job.status === "IN_PROGRESS" ||
          isCompleted) && (
          <div
            data-testid="mission-transporter"
            className="mt-6 bg-surface rounded-card shadow-card p-5"
          >
            <h3 className="text-[14px] font-bold text-ink-700 mb-3 flex items-center gap-2">
              <Truck className="w-4 h-4 text-brand-600" />
              {t.jobDetail.assignedTransporter}
            </h3>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* P0-02 / P2-06: Lien profil transporteur */}
                <Link
                  href={`/profile/${job.accepted_transporter.id}`}
                  className="w-10 h-10 rounded-full bg-brand-600/10 flex items-center justify-center text-brand-600 font-bold text-sm hover:ring-2 hover:ring-brand-300 transition-all"
                >
                  {(job.accepted_transporter.name || "T")[0]}
                </Link>
                <div>
                  <Link
                    href={`/profile/${job.accepted_transporter.id}`}
                    className="text-sm font-medium text-neutral-900 hover:text-brand-600 hover:underline transition-colors"
                  >
                    {job.accepted_transporter.name}
                  </Link>
                </div>
              </div>
              <div className="text-end">
                <p className="text-[17px] font-extrabold tracking-heading text-ink-900">
                  {formatTND(Number(job.accepted_transporter.total_price) || 0)}
                </p>
                <p className="text-xs text-neutral-500">
                  {t.jobDetail.acceptedPrice}
                </p>
              </div>
            </div>
            <CallLink
              name={job.accepted_transporter.name ?? ""}
              phone={job.accepted_transporter.phone}
              testId="mission-call-transporter"
            />
            {/* P2-06: Quick link to profile */}
            <Link
              href={`/profile/${job.accepted_transporter.id}`}
              className="mt-3 w-full py-2 text-sm text-brand-600 border border-brand-600/20 rounded-lg font-medium hover:bg-brand-600/5 transition-colors flex items-center justify-center gap-1.5"
            >
              {t.jobDetail.viewFullProfile}
              <ArrowRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
            </Link>
          </div>
        )}
    </>
  );
}
