"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { ReviewData } from "@/components/reviews/ReviewCard";
import { type TransporterData } from "./transporterProfileTypes";

interface ProfileCompletenessCardProps {
  isOwner: boolean;
  t_i18n: AppTranslationKeys;
  t: TransporterData;
  visibleReviews: ReviewData[];
}

/** Ce qu'il reste à remplir, visible du seul propriétaire. */
export default function ProfileCompletenessCard({
  isOwner,
  t_i18n,
  t,
  visibleReviews,
}: ProfileCompletenessCardProps) {
  return (
    <>
      {isOwner &&
        (() => {
          const checks = [
            {
              label: t_i18n.profile.profilePhotoCheck,
              done: !!t.avatar_url,
              weight: 15,
            },
            {
              label: t_i18n.profile.vehiclePhotoCheck,
              done: !!(t.vehicle_photos && t.vehicle_photos.length > 0),
              weight: 15,
            },
            {
              label: t_i18n.profile.vehicleType,
              done: !!t.vehicle_type,
              weight: 10,
            },
            {
              label: t_i18n.profile.capacity,
              done: !!t.vehicle_capacity_kg,
              weight: 10,
            },
            {
              label: t_i18n.profile.serviceZones,
              done: t.service_areas.length > 0,
              weight: 15,
            },
            {
              label: t_i18n.profile.specializations,
              done: t.specializations.length > 0,
              weight: 10,
            },
            {
              label: t_i18n.profile.jobCompletedCheck,
              done: (t.total_jobs_completed || 0) > 0,
              weight: 15,
            },
            {
              label: t_i18n.profile.reviewReceivedCheck,
              done: visibleReviews.length > 0,
              weight: 10,
            },
          ];
          const pct = checks.reduce(
            (sum, c) => sum + (c.done ? c.weight : 0),
            0,
          );
          const missing = checks.filter((c) => !c.done).slice(0, 3);
          if (pct >= 100) return null;
          return (
            <div className="bg-surface rounded-card shadow-card overflow-hidden shadow-sm">
              <div className="px-5 py-3 bg-blue-50 border-b border-line flex items-center justify-between">
                <h3 className="text-sm font-bold text-neutral-700">
                  {t_i18n.profile.completenessTitle}
                </h3>
                <span className="text-xs font-bold text-brand-600">{pct}%</span>
              </div>
              <div className="p-5 flex flex-col gap-3">
                <div className="w-full bg-neutral-100 rounded-full h-2 overflow-hidden">
                  <div
                    className="h-2 rounded-full transition-all duration-700 bg-blue-700"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {missing.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    {missing.map((m, i) => (
                      <li
                        key={i}
                        className="flex items-center gap-2 text-[11px] text-neutral-500"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-400 shrink-0" />
                        <span>
                          {t_i18n.profile.addCheck} {m.label}
                        </span>
                      </li>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
    </>
  );
}
