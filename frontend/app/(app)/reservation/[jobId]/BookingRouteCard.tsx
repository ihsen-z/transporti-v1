"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { type TransportReserve as JobData } from "@/lib/services/bookings";
import { MapPin, Truck, Clock } from "lucide-react";
import { useVilles } from "@/lib/i18n/textesServeur";

interface BookingRouteCardProps {
  t: AppTranslationKeys;
  job: JobData;
  formatDate: (dateStr: string) => string;
}

/** Résumé du trajet réservé. */
export default function BookingRouteCard({
  t,
  job,
  formatDate,
}: BookingRouteCardProps) {
  const { ville } = useVilles();
  return (
    <>
      <div className="bg-surface rounded-card shadow-card shadow-sm p-6">
        <h2 className="text-[14px] font-bold text-ink-700 mb-4 flex items-center gap-2">
          <Truck className="w-4 h-4 text-brand-600" />
          {t.booking.routeDetails}
        </h2>
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-orange-50 rounded-lg flex items-center justify-center flex-shrink-0">
              <MapPin className="w-4 h-4 text-orange-500" />
            </div>
            <div>
              <p className="text-xs text-neutral-400 font-medium">
                {t.booking.departure}
              </p>
              <p className="text-sm text-neutral-900">
                {ville(job.pickup_address || job.pickup_governorate)}
              </p>
            </div>
          </div>
          <div className="ms-4 border-s-2 border-dashed border-neutral-200 h-4" />
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center flex-shrink-0">
              <MapPin className="w-4 h-4 text-green-500" />
            </div>
            <div>
              <p className="text-xs text-neutral-400 font-medium">
                {t.booking.destination}
              </p>
              <p className="text-sm text-neutral-900">
                {ville(job.dropoff_address || job.dropoff_governorate)}
              </p>
            </div>
          </div>
        </div>

        {job.scheduled_time && (
          <div className="mt-4 pt-4 border-t border-line flex items-center gap-2 text-sm text-neutral-600">
            <Clock className="w-4 h-4 text-neutral-400" />
            {formatDate(job.scheduled_time)}
          </div>
        )}
      </div>
    </>
  );
}
