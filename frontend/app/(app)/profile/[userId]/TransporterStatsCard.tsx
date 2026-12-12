"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import {
  TrendingUp,
  CheckCircle2,
  Truck as TruckIcon,
  Clock,
} from "lucide-react";
import { StatItem } from "./StatItem";
import { type TransporterData } from "./transporterProfileTypes";

interface TransporterStatsCardProps {
  t_i18n: AppTranslationKeys;
  t: TransporterData;
}

/** Chiffres du transporteur. */
export default function TransporterStatsCard({
  t_i18n,
  t,
}: TransporterStatsCardProps) {
  return (
    <>
      <div className="bg-surface rounded-card shadow-card overflow-hidden shadow-sm">
        <div className="px-5 py-3 bg-neutral-50 border-b border-line flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-neutral-400" />
          <h3 className="text-sm font-bold text-neutral-700">
            {t_i18n.profile.statistics}
          </h3>
        </div>
        <div className="p-5">
          <div className="grid grid-cols-2 gap-5">
            <StatItem
              icon={TrendingUp}
              value={`${t.trust_score}/100`}
              label={t_i18n.profile.trustScore}
              color="bg-blue-50 text-blue-700"
            />
            <StatItem
              icon={CheckCircle2}
              value={`${t.completion_rate || 0}%`}
              label={t_i18n.profile.completionRate}
              color="bg-green-50 text-green-600"
            />
            <StatItem
              icon={TruckIcon}
              value={t.total_jobs_completed || 0}
              label={t_i18n.profile.totalJobs}
              color="bg-blue-50 text-blue-700"
            />
            <StatItem
              icon={Clock}
              value={`${t.avg_response_time_min || "--"} min`}
              label={t_i18n.profile.avgResponseTime}
              color="bg-warning-50 text-warning-600"
            />
          </div>
        </div>
      </div>
    </>
  );
}
