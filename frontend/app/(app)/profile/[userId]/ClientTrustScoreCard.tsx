"use client";

import { CheckCircle2 } from "lucide-react";
import type { ClientData } from "./clientProfileTypes";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ClientTrustScoreCardProps {
  c: ClientData;
}

/** Score de confiance du client. */
export default function ClientTrustScoreCard({ c }: ClientTrustScoreCardProps) {
  const { t } = useAppI18n();
  return (
    <>
      {c.client_trust_score && (
        <div className="bg-surface rounded-card shadow-card p-6 shadow-sm">
          <h3 className="text-[15.5px] font-bold text-ink-900 mb-3 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-500" />
            {t.profile.trustScore}
          </h3>
          <div className="flex items-center gap-4">
            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold border-4 ${
                c.client_trust_score.score >= 80
                  ? "border-green-400 text-green-600 bg-green-50"
                  : c.client_trust_score.score >= 60
                    ? "border-amber-400 text-warning-600 bg-warning-50"
                    : c.client_trust_score.score >= 40
                      ? "border-orange-400 text-orange-600 bg-orange-50"
                      : "border-neutral-300 text-neutral-500 bg-neutral-50"
              }`}
            >
              {c.client_trust_score.score}
            </div>
            <div>
              <span
                className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${
                  c.client_trust_score.label === "excellent"
                    ? "bg-green-100 text-green-700"
                    : c.client_trust_score.label === "good"
                      ? "bg-warning-100 text-warning-700"
                      : c.client_trust_score.label === "average"
                        ? "bg-orange-100 text-orange-700"
                        : "bg-neutral-100 text-neutral-600"
                }`}
              >
                {c.client_trust_score.label === "excellent"
                  ? t.ecrans.profilClient.excellent
                  : c.client_trust_score.label === "good"
                    ? t.ecrans.profilClient.bon
                    : c.client_trust_score.label === "average"
                      ? t.ecrans.profilClient.moyen
                      : t.ecrans.profilClient.nouveau}
              </span>
              <p className="text-xs text-neutral-400 mt-1">
                {t.ecrans.profilClient.surCent}
              </p>
            </div>
          </div>
          {/* Mini progress bar */}
          <div className="mt-3 h-1.5 bg-neutral-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                c.client_trust_score.score >= 80
                  ? "bg-green-500"
                  : c.client_trust_score.score >= 60
                    ? "bg-warning-500"
                    : c.client_trust_score.score >= 40
                      ? "bg-orange-500"
                      : "bg-neutral-400"
              }`}
              style={{ width: `${c.client_trust_score.score}%` }}
            />
          </div>
        </div>
      )}
    </>
  );
}
