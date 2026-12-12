"use client";

import type { PlatformConfig } from "@/lib/platform/config";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { Star, ShieldCheck, AlertTriangle, Wallet } from "lucide-react";

interface TrustSecurityBannerProps {
  t: AppTranslationKeys;
  paymentConfig: PlatformConfig;
}

/** Rappel des garanties de la plateforme. */
export default function TrustSecurityBanner({
  t,
  paymentConfig,
}: TrustSecurityBannerProps) {
  return (
    <>
      <div className="bg-surface rounded-card shadow-card p-4 border border-neutral-200">
        <h3 className="text-[14px] font-bold text-ink-700 mb-3 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-green-600" />
          {t.jobDetail.trustTitle}
        </h3>
        <ul className="flex flex-col gap-2">
          <li className="flex items-start gap-2 text-xs text-neutral-600">
            <ShieldCheck className="w-3.5 h-3.5 text-green-500 flex-shrink-0 mt-0.5" />
            <span>{t.jobDetail.trustVerified}</span>
          </li>
          <li className="flex items-start gap-2 text-xs text-neutral-600">
            <Wallet className="w-3.5 h-3.5 text-brand-600 flex-shrink-0 mt-0.5" />
            <span>
              {paymentConfig.online_payment_enabled
                ? t.jobDetail.trustEscrow
                : t.jobDetail.trustCash}
            </span>
          </li>
          <li className="flex items-start gap-2 text-xs text-neutral-600">
            <AlertTriangle className="w-3.5 h-3.5 text-warning-500 flex-shrink-0 mt-0.5" />
            <span>{t.jobDetail.trustDisputes}</span>
          </li>
          <li className="flex items-start gap-2 text-xs text-neutral-600">
            <Star className="w-3.5 h-3.5 text-warning-400 flex-shrink-0 mt-0.5" />
            <span>{t.jobDetail.trustReviews}</span>
          </li>
        </ul>
      </div>
    </>
  );
}
