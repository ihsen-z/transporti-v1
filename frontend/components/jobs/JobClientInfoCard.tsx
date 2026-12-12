"use client";

import type { JobDetail } from "@/lib/types/jobs";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { Star, ArrowRight } from "lucide-react";
import Link from "next/link";

interface JobClientInfoCardProps {
  isTransporter: boolean;
  job: JobDetail;
  t: AppTranslationKeys;
}

/** Fiche du client, montrée au transporteur. */
export default function JobClientInfoCard({
  isTransporter,
  job,
  t,
}: JobClientInfoCardProps) {
  return (
    <>
      {isTransporter && job.owner && (
        <Link
          href={`/profile/${job.owner.id}`}
          className="block bg-surface rounded-card shadow-card p-4 border border-neutral-200 hover:border-brand-300 hover-lift group"
        >
          <h3 className="text-[14px] font-bold text-ink-700 mb-3">
            {t.jobDetail.client}
          </h3>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-brand-600/10 flex items-center justify-center text-brand-600 font-bold text-sm">
              {(job.owner.first_name || job.owner.name?.[0] || "C")[0]}
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-neutral-900 group-hover:text-brand-600 transition-colors">
                {job.owner.name ||
                  `${job.owner.first_name || t.jobDetail.client} ${(job.owner.last_name || "")[0]}.`}
              </p>
              {job.owner.rating && (
                <div className="flex items-center gap-1 text-xs text-neutral-500">
                  <Star className="w-3 h-3 text-warning-400 fill-warning-400" />
                  {job.owner.rating.toFixed(1)} · {job.owner.review_count || 0}{" "}
                  {t.profile.reviews}
                </div>
              )}
            </div>
            <ArrowRight className="w-4 h-4 text-neutral-300 group-hover:text-brand-500 transition-colors rtl:-scale-x-100" />
          </div>
        </Link>
      )}
    </>
  );
}
