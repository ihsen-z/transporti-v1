"use client";

import { CheckCircle2 } from "lucide-react";
import type { ClientData } from "./clientProfileTypes";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ClientCompletenessCardProps {
  isOwner: boolean;
  editing: boolean;
  c: ClientData;
}

/** Ce qu'il reste à remplir, visible du seul propriétaire. */
export default function ClientCompletenessCard({
  isOwner,
  editing,
  c,
}: ClientCompletenessCardProps) {
  const { t } = useAppI18n();
  return (
    <>
      {isOwner &&
        !editing &&
        (() => {
          const checks = [
            {
              label: t.profile.profilePhotoCheck,
              done: !!c.avatar_url,
              weight: 20,
            },
            {
              label: t.ecrans.profilClient.bioRenseignee,
              done: !!(c.bio && c.bio.length > 10),
              weight: 20,
            },
            {
              label: t.ecrans.profilClient.adresseRenseignee,
              done: !!c.address_summary,
              weight: 15,
            },
            {
              label: t.ecrans.profilClient.telephoneRenseigne,
              done: !!c.phone,
              weight: 15,
            },
            {
              label: t.ecrans.profilClient.unTransport,
              done: c.completed_jobs > 0,
              weight: 15,
            },
            {
              label: t.ecrans.profilClient.unAvis,
              done: c.review_count > 0,
              weight: 15,
            },
          ];
          const pct = checks.reduce(
            (sum, ch) => sum + (ch.done ? ch.weight : 0),
            0,
          );
          if (pct >= 100) return null;
          const missing = checks.filter((ch) => !ch.done);
          return (
            <div className="bg-surface rounded-card shadow-card p-6 shadow-sm">
              <h3 className="text-[15.5px] font-bold text-ink-900 mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-warning-500" />
                {t.profile.completenessTitle}
              </h3>
              <div className="flex items-center gap-3 mb-3">
                <div className="flex-1 h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-warning-500 rounded-full transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-sm font-bold text-warning-600">
                  {pct}%
                </span>
              </div>
              {missing.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <p className="text-xs text-neutral-400 mb-1">
                    {t.ecrans.profilClient.suggestions}
                  </p>
                  {missing.slice(0, 3).map((m) => (
                    <p
                      key={m.label}
                      className="text-xs text-neutral-600 flex items-center gap-1.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />
                      {m.label}
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
    </>
  );
}
