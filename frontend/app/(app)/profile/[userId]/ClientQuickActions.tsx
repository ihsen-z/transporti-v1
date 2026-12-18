"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { Mail, Briefcase, Package } from "lucide-react";
import Link from "next/link";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ClientQuickActionsProps {
  isOwner: boolean;
  editing: boolean;
  canalClassique: boolean;
  tI18n: AppTranslationKeys;
}

/** Raccourcis du propriétaire du profil. */
export default function ClientQuickActions({
  isOwner,
  editing,
  canalClassique,
  tI18n,
}: ClientQuickActionsProps) {
  const { t } = useAppI18n();
  return (
    <>
      {isOwner && !editing && (
        <div className="bg-orange-50 rounded-2xl border border-amber-100 p-6">
          <h3 className="text-[15.5px] font-bold text-ink-900 mb-3">
            {t.ecrans.profilClient.actionsRapides}
          </h3>
          <div className="flex flex-col gap-2">
            <Link
              href={canalClassique ? "/demandes/nouvelle" : "/recherche"}
              className="flex items-center gap-2 px-4 py-3 bg-surface rounded-tile text-sm font-medium text-neutral-700 hover:bg-warning-50 hover:text-warning-700 transition-colors border border-line"
            >
              <Package className="w-4 h-4" />
              {canalClassique ? tI18n.nav.publishAd : tI18n.nav.findTrip}
            </Link>
            <Link
              href="/jobs"
              className="flex items-center gap-2 px-4 py-3 bg-surface rounded-tile text-sm font-medium text-neutral-700 hover:bg-warning-50 hover:text-warning-700 transition-colors border border-line"
            >
              <Briefcase className="w-4 h-4" />
              {t.ecrans.profilClient.mesTransports}
            </Link>
            <Link
              href="/messages"
              className="flex items-center gap-2 px-4 py-3 bg-surface rounded-tile text-sm font-medium text-neutral-700 hover:bg-warning-50 hover:text-warning-700 transition-colors border border-line"
            >
              <Mail className="w-4 h-4" />
              {t.nav.messages}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
