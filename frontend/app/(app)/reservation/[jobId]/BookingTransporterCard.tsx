"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { type TransportReserve as JobData } from "@/lib/services/bookings";
import { ShieldCheck, User, Phone } from "lucide-react";

interface BookingTransporterCardProps {
  job: JobData;
  t: AppTranslationKeys;
}

/** Transporteur de la réservation. */
export default function BookingTransporterCard({
  job,
  t,
}: BookingTransporterCardProps) {
  return (
    <>
      {job.accepted_transporter && (
        <div className="bg-surface rounded-card shadow-card shadow-sm p-6">
          <h2 className="text-[14px] font-bold text-ink-700 mb-4 flex items-center gap-2">
            <User className="w-4 h-4 text-brand-600" />
            {t.booking.transportAssigned}
          </h2>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-brand-600/10 flex items-center justify-center text-brand-600 font-bold text-lg">
                {(job.accepted_transporter.name || "T")[0]}
              </div>
              <div>
                <p className="font-semibold text-neutral-900 flex items-center gap-1.5">
                  {job.accepted_transporter.name}
                  <ShieldCheck className="w-4 h-4 text-green-500" />
                </p>
                {job.accepted_transporter.phone && (
                  <p className="text-xs text-neutral-500">
                    <Phone className="me-1 inline h-3 w-3" aria-hidden />
                    {job.accepted_transporter.phone}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
