"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { formatTND } from "@/lib/format";
import { interpolate } from "@/lib/i18n/interpolate";
import { CreditCard, Banknote, Clock, Wallet } from "lucide-react";

/** Montants fixés par l'offre acceptée ; `rate` est en pourcentage. */
export interface CommissionDetail {
  rate: number;
  amount: number;
  net: number;
}

interface BookingFinancialCardProps {
  t: AppTranslationKeys;
  price: number;
  /** `null` tant qu'aucune réservation n'existe. */
  commission: CommissionDetail | null;
  isDigital: boolean;
  isCOD: boolean;
}

/** Détail du prix et moyen de paiement. */
export default function BookingFinancialCard({
  t,
  price,
  commission,
  isDigital,
  isCOD,
}: BookingFinancialCardProps) {
  return (
    <>
      <div className="bg-surface rounded-card shadow-card shadow-sm p-6">
        <h2 className="text-[14px] font-bold text-ink-700 mb-4 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-brand-600" />
          {t.booking.financialDetails}
        </h2>

        <div className="flex flex-col gap-3">
          <div className="flex justify-between text-sm">
            <span className="text-neutral-600">{t.booking.transportPrice}</span>
            <span className="font-medium text-neutral-900">
              {formatTND(price)}
            </span>
          </div>
          {commission && (
            <>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-600">
                  {interpolate(t.booking.platformFeePct, {
                    rate: commission.rate.toFixed(0),
                  })}
                </span>
                <span className="text-neutral-500">
                  - {formatTND(commission.amount)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-600 font-medium">
                  {t.booking.transporterNet}
                </span>
                <span className="font-semibold text-brand-600">
                  {formatTND(commission.net)}
                </span>
              </div>
            </>
          )}
          <div className="border-t border-line pt-3 flex justify-between">
            <span className="font-semibold text-neutral-900">
              {t.booking.totalPayClient}
            </span>
            <span className="text-xl font-bold text-brand-600">
              {formatTND(price)}
            </span>
          </div>
        </div>

        {/* Payment Method Badge */}
        <div className="mt-4 pt-4 border-t border-line">
          {isDigital ? (
            <div className="flex items-center gap-3 p-3 bg-brand-600/5 rounded-xl border border-brand-600/10">
              <CreditCard className="w-5 h-5 text-brand-600" />
              <div>
                <p className="text-[14px] font-bold text-ink-900">
                  {t.booking.paymentDigital}
                </p>
                <p className="text-xs text-neutral-500">
                  {t.booking.paymentDigitalDesc}
                </p>
              </div>
            </div>
          ) : isCOD ? (
            <div className="flex items-center gap-3 p-3 bg-green-50 rounded-xl border border-green-200">
              <Banknote className="w-5 h-5 text-green-600" />
              <div>
                <p className="text-[14px] font-bold text-ink-900">
                  {t.booking.paymentCODParen}
                </p>
                <p className="text-xs text-neutral-500">
                  {t.booking.paymentCODAtDelivery}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-3 bg-neutral-50 rounded-xl border border-neutral-200">
              <Clock className="w-5 h-5 text-neutral-400" />
              <div>
                <p className="text-[14px] font-bold text-ink-900">
                  {t.booking.paymentPending}
                </p>
                <p className="text-xs text-neutral-500">
                  {t.booking.paymentPendingDesc}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
