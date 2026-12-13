"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import Link from "next/link";
import { Truck } from "lucide-react";
import { interpolate } from "@/lib/i18n/interpolate";
import type { JobFormData } from "@/lib/types/jobs";

interface MatchingTripsBannerProps {
  isReturnTrip: boolean;
  matchCount: number | null;
  t: AppTranslationKeys;
  formData: JobFormData;
}

/** Trajets retour déjà publiés sur ce corridor. */
export default function MatchingTripsBanner({
  isReturnTrip,
  matchCount,
  t,
  formData,
}: MatchingTripsBannerProps) {
  return (
    <>
      {!isReturnTrip && (matchCount ?? 0) > 0 && (
        <div className="mb-6 flex items-start gap-3 bg-blue-50 rounded-tile p-4">
          <Truck className="w-5 h-5 text-blue-700 mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-blue-800">
              {interpolate(t.newJob.matchBannerTitle, {
                count: matchCount as number,
              })}
            </p>
            <p className="text-xs text-blue-700 mt-0.5">
              {t.newJob.matchBannerDesc}
            </p>
          </div>
          <Link
            href={`/recherche?pickup_governorate=${encodeURIComponent(formData.pickup_governorate)}&dropoff_governorate=${encodeURIComponent(formData.dropoff_governorate)}`}
            className="flex-shrink-0 px-4 py-2 bg-blue-700 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors"
          >
            {t.newJob.matchBannerCta}
          </Link>
        </div>
      )}
    </>
  );
}
