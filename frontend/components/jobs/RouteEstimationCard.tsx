"use client";

import type { JobDetail } from "@/lib/types/jobs";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { MapPin, Route } from "lucide-react";
import { useVilles } from "@/lib/i18n/textesServeur";

interface RouteEstimationCardProps {
  job: JobDetail;
  t: AppTranslationKeys;
}

/** Distance et durée estimées du trajet. */
export default function RouteEstimationCard({
  job,
  t,
}: RouteEstimationCardProps) {
  const { ville } = useVilles();
  return (
    <>
      {job.pickup_governorate && job.dropoff_governorate && (
        <div className="bg-surface rounded-card shadow-card p-4 border border-neutral-200">
          <h3 className="text-[14px] font-bold text-ink-700 mb-2 flex items-center gap-2">
            <Route className="w-4 h-4 text-brand-600" />
            {t.jobDetail.routeEstimation}
          </h3>
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1 text-neutral-600">
              <MapPin className="w-3.5 h-3.5 text-orange-500" />
              {ville(job.pickup_governorate)}
            </div>
            <span className="text-neutral-400 rtl:-scale-x-100">→</span>
            <div className="flex items-center gap-1 text-neutral-600">
              <MapPin className="w-3.5 h-3.5 text-green-500" />
              {ville(job.dropoff_governorate)}
            </div>
          </div>
          {/* Avant accord, le serveur masque l'adresse : on le dit plutôt
                    que de laisser croire à une annonce incomplète. */}
          {job.addresses_masked && (
            <p className="mt-2 text-xs text-neutral-500">
              {t.jobDetail.addressesMasked}
            </p>
          )}
        </div>
      )}
    </>
  );
}
