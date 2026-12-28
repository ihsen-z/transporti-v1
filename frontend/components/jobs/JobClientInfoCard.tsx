"use client";

import type { JobDetail } from "@/lib/types/jobs";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { Star, ArrowRight } from "lucide-react";
import Link from "next/link";
import { CallLink } from "./CallLink";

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
  // Sur un trajet retour, `owner` est le transporteur lui-même : la fiche lui
  // montrait son propre nom. Le client n'y est connu qu'une fois d'accord.
  const owner = job.is_return_trip ? null : job.owner;
  const contact = job.client_contact ?? null;
  const client = contact ?? owner;
  if (!isTransporter || !client) return null;

  const name =
    client.name ||
    (owner
      ? `${owner.first_name || t.jobDetail.client} ${(owner.last_name || "")[0]}.`
      : t.jobDetail.client);

  return (
    <div
      data-testid="mission-client"
      className="bg-surface rounded-card shadow-card p-4 border border-neutral-200"
    >
      <h3 className="text-[14px] font-bold text-ink-700 mb-3">
        {t.jobDetail.client}
      </h3>
      <Link
        href={`/profile/${client.id}`}
        className="flex items-center gap-3 group"
      >
        <div className="w-10 h-10 rounded-full bg-brand-600/10 flex items-center justify-center text-brand-600 font-bold text-sm">
          {name[0]}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-neutral-900 group-hover:text-brand-600 transition-colors">
            {name}
          </p>
          {owner?.rating && (
            <div className="flex items-center gap-1 text-xs text-neutral-500">
              <Star className="w-3 h-3 text-warning-400 fill-warning-400" />
              {owner.rating.toFixed(1)} · {owner.review_count || 0}{" "}
              {t.profile.reviews}
            </div>
          )}
        </div>
        <ArrowRight className="w-4 h-4 text-neutral-300 group-hover:text-brand-500 transition-colors rtl:-scale-x-100" />
      </Link>
      <CallLink
        name={name}
        phone={contact?.phone}
        testId="mission-call-client"
      />
    </div>
  );
}
