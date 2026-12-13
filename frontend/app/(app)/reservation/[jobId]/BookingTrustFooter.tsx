"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { ShieldCheck, Star, Wallet } from "lucide-react";

interface BookingTrustFooterProps {
  t: AppTranslationKeys;
  isDigital: boolean;
}

/** Rappel des garanties. */
export default function BookingTrustFooter({
  t,
  isDigital,
}: BookingTrustFooterProps) {
  return (
    <>
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="w-5 h-5 text-brand-600" />
          <h3 className="font-semibold text-neutral-900 text-sm">
            {t.booking.protectedTitle}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-neutral-600">
              {t.booking.protectedVerified}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <Wallet className="w-4 h-4 text-brand-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-neutral-600">
              {/* Le séquestre n'existe que pour une réservation payée en
                      ligne ; en espèces, le code de livraison protège. */}
              {isDigital ? t.booking.protectedEscrow : t.booking.protectedCash}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <Star className="w-4 h-4 text-warning-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-neutral-600">
              {t.booking.protectedSupport}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
