"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import {
  type Escrow as EscrowData,
  type Reservation as BookingData,
} from "@/lib/services/bookings";
import { interpolate } from "@/lib/i18n/interpolate";
import {
  Banknote,
  ShieldCheck,
  Clock,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

interface BookingEscrowCardProps {
  isDigital: boolean;
  t: AppTranslationKeys;
  escrow: EscrowData | null;
  escrowStatusConfig: Record<
    string,
    { label: string; color: string; bg: string }
  >;
  booking: BookingData | null;
  formatDate: (dateStr: string) => string;
  escrowActive: boolean;
  escrowReleased: boolean;
}

/** État du séquestre, pour un paiement en ligne. */
export default function BookingEscrowCard({
  isDigital,
  t,
  escrow,
  escrowStatusConfig,
  booking,
  formatDate,
  escrowActive,
  escrowReleased,
}: BookingEscrowCardProps) {
  return (
    <>
      {isDigital && (
        <div className="bg-surface rounded-card shadow-card shadow-sm p-6">
          <h2 className="text-[14px] font-bold text-ink-700 mb-4 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-green-600" />
            {t.booking.escrowStatusTitle}
          </h2>

          {escrow ? (
            <div
              className={`p-4 rounded-xl border ${escrowStatusConfig[escrow.status]?.bg || "bg-neutral-50 border-neutral-200"}`}
            >
              <div className="flex items-center gap-2">
                {escrow.status === "HELD" ? (
                  <ShieldCheck className="w-5 h-5 text-green-600" />
                ) : escrow.status === "RELEASED" ? (
                  <CheckCircle className="w-5 h-5 text-blue-600" />
                ) : (
                  <Clock className="w-5 h-5 text-warning-600" />
                )}
                <span
                  className={`font-semibold ${escrowStatusConfig[escrow.status]?.color || "text-neutral-700"}`}
                >
                  {escrowStatusConfig[escrow.status]?.label || escrow.status}
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-2 mb-4">
                {interpolate(t.booking.escrowAmount, {
                  amount: escrow.amount,
                })}
              </p>

              {/* Timeline */}
              <div className="space-y-3 relative before:absolute before:inset-0 before:ms-2 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-[1.5px] before:bg-[#DFE4EE]">
                {/* Booking Created */}
                {booking?.created_at && (
                  <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                    <div className="flex items-center justify-center w-4 h-4 rounded-full border-2 border-white bg-neutral-300 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2" />
                    <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-2 rounded border border-line bg-white shadow-sm">
                      <div className="flex items-center justify-between mb-1">
                        <div className="font-medium text-xs text-neutral-900">
                          {t.booking.timelineBookingCreated}
                        </div>
                        <time className="text-[10px] font-medium text-neutral-500">
                          {formatDate(booking.created_at)}
                        </time>
                      </div>
                    </div>
                  </div>
                )}
                {/* Escrow Initiated/Held */}
                {escrow?.created_at && (
                  <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                    <div
                      className={`flex items-center justify-center w-4 h-4 rounded-full border-2 border-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 ${escrow.status === "HELD" || escrow.status === "RELEASED" ? "bg-green-500" : "bg-neutral-300"}`}
                    />
                    <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-2 rounded border border-line bg-white shadow-sm">
                      <div className="flex items-center justify-between mb-1">
                        <div className="font-medium text-xs text-neutral-900">
                          {t.booking.timelineFundsSecured}
                        </div>
                        <time className="text-[10px] font-medium text-neutral-500">
                          {formatDate(escrow.created_at)}
                        </time>
                      </div>
                    </div>
                  </div>
                )}
                {/* Escrow Released */}
                <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                  <div
                    className={`flex items-center justify-center w-4 h-4 rounded-full border-2 border-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 ${escrow.status === "RELEASED" ? "bg-blue-500" : "bg-neutral-300"}`}
                  />
                  <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-2 rounded border border-line bg-white shadow-sm">
                    <div className="flex items-center justify-between mb-1">
                      <div className="font-medium text-xs text-neutral-900">
                        {t.booking.timelineFundsReleased}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-tile bg-warning-50 p-4">
              <div className="flex items-center gap-2 text-warning-700">
                <AlertCircle className="h-5 w-5" strokeWidth={2} />
                <span className="text-[14.5px] font-bold">
                  {t.booking.paymentNotYetDone}
                </span>
              </div>
              <p className="mt-1 text-[12.5px] text-warning-700/80">
                {t.booking.clickPayToSecure}
              </p>
            </div>
          )}

          {/* Escrow Active Confirmation */}
          {escrowActive && (
            <div className="mt-4 rounded-tile bg-green-50 p-3.5 text-center">
              <p className="inline-flex items-center gap-2 text-[14px] font-bold text-green-800">
                <ShieldCheck className="h-4 w-4" strokeWidth={2.2} />
                {t.booking.escrowSecuredTitle}
              </p>
              <p className="text-xs text-green-600 mt-1">
                {t.booking.escrowSecuredDesc}
              </p>
            </div>
          )}

          {escrowReleased && (
            <div className="mt-4 rounded-tile bg-blue-50 p-3.5 text-center">
              <p className="inline-flex items-center gap-2 text-[14px] font-bold text-blue-800">
                <Banknote className="h-4 w-4" strokeWidth={2.2} />
                {t.booking.escrowReleasedTitle}
              </p>
              <p className="text-xs text-blue-600 mt-1">
                {t.booking.escrowReleasedDesc}
              </p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
