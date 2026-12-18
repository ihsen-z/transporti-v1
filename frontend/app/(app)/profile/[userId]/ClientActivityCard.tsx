"use client";

import { Briefcase, CheckCircle2, Package, FileText } from "lucide-react";
import type { ClientData } from "./clientProfileTypes";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ClientActivityCardProps {
  c: ClientData;
}

/** Résumé de l'activité du client. */
export default function ClientActivityCard({ c }: ClientActivityCardProps) {
  const { t } = useAppI18n();
  return (
    <>
      <div className="bg-surface rounded-card shadow-card p-6 shadow-sm">
        <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-4 flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-warning-500" />
          {t.ecrans.profilClient.historique}
        </h3>
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between py-3 border-b border-neutral-50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-warning-50 text-warning-600 flex items-center justify-center">
                <Package className="w-4 h-4" />
              </div>
              <span className="text-sm text-neutral-700">
                {t.ecrans.profilClient.totalAnnonces}
              </span>
            </div>
            <span className="text-[17px] font-extrabold tracking-heading text-ink-900">
              {c.total_jobs_posted}
            </span>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-neutral-50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-green-50 text-green-600 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <span className="text-sm text-neutral-700">
                {t.ecrans.profilClient.transportsTermines}
              </span>
            </div>
            <span className="text-[17px] font-extrabold tracking-heading text-ink-900">
              {c.completed_jobs}
            </span>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-neutral-50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Briefcase className="w-4 h-4" />
              </div>
              <span className="text-sm text-neutral-700">
                {t.ecrans.profilClient.annoncesActives}
              </span>
            </div>
            <span className="text-[17px] font-extrabold tracking-heading text-ink-900">
              {c.active_jobs}
            </span>
          </div>
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <span className="text-sm text-neutral-700">
                {t.ecrans.profilClient.offresRecues}
              </span>
            </div>
            <span className="text-[17px] font-extrabold tracking-heading text-ink-900">
              {c.total_offers_received}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
