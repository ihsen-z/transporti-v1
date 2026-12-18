"use client";

import Link from "next/link";
import StatusBadge from "@/components/ui/StatusBadge";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { Truck, Package, PlusCircle, Search, ArrowRight } from "lucide-react";
import OnboardingWizard from "@/components/onboarding/OnboardingWizard";
import {
  BandHeroCard,
  StatTile,
  StatTileGrid,
} from "@/components/dashboard/BandHeroCard";
import { retourEnPremier } from "@/lib/flags";
import { useCanalClassiqueOuvert } from "@/hooks/usePlatformConfig";
import { urlJob } from "@/lib/routes/jobs";
import type { ClientStats, RecentJob } from "./dashboardTypes";
import { useVilles } from "@/lib/i18n/textesServeur";

/* -------------------------------------------------------------------------- */
/*  CLIENT Dashboard                                                          */
/* -------------------------------------------------------------------------- */

export function ClientDashboard({
  stats,
  recentJobs,
  dateLocale,
  salutation,
}: {
  stats: ClientStats;
  recentJobs: RecentJob[];
  dateLocale: string;
  salutation: string;
}) {
  const { trajet: nomTrajet } = useVilles();
  const { t } = useAppI18n();
  // Canal classique fermé (défaut tant que le serveur n'a pas répondu) :
  // aucune invitation à publier une demande ni à parcourir le fil classique.
  const canalClassique = useCanalClassiqueOuvert();
  const retourDAbord = retourEnPremier(canalClassique);
  return (
    <>
      {/* Onboarding Wizard — shown only on first visits */}
      <OnboardingWizard />

      {/* Carte verre chevauchant le bandeau : promesse + indicateurs.
          L'action est BLEUE, pas orange : sur les écrans qui portent la nav
          basse, le seul orange autorisé est son bouton flottant (charte §1). */}
      <BandHeroCard>
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-semibold text-on-blue-300">
            {salutation}
          </p>
          <h2 className="text-[21px] font-extrabold leading-[1.25] tracking-heading text-white">
            {retourDAbord ? t.dashboard.clientCTAFirst : t.dashboard.clientCTA}
          </h2>
          <p className="max-w-lg text-[14.5px] leading-[1.5] text-on-blue-300">
            {!canalClassique
              ? t.dashboard.clientCTAReturnOnlyDesc
              : retourDAbord
                ? t.dashboard.clientCTAFirstDesc
                : t.dashboard.clientCTADesc}
          </p>
        </div>

        <StatTileGrid>
          <StatTile label={t.dashboard.activeAds} value={stats.active_jobs} />
          <StatTile
            label={t.dashboard.offersReceived}
            value={stats.total_offers_received}
          />
          <StatTile
            label={t.dashboard.completedMissions}
            value={stats.completed_jobs}
          />
          <StatTile
            label={t.dashboard.pendingOffersLabel}
            value={stats.pending_offers}
          />
        </StatTileGrid>

        {retourDAbord ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/recherche" className="btn-base btn-secondary flex-1">
              <Search className="h-[18px] w-[18px]" strokeWidth={2.2} />
              {t.dashboard.findTripCTA}
            </Link>
            {canalClassique && (
              <Link
                href="/demandes/nouvelle"
                className="btn-base btn-ghost-on-blue flex-1"
              >
                <PlusCircle className="h-[18px] w-[18px]" strokeWidth={2.2} />
                {t.dashboard.publishAd}
              </Link>
            )}
          </div>
        ) : (
          <Link href="/demandes/nouvelle" className="btn-base btn-secondary">
            <PlusCircle className="h-[18px] w-[18px]" strokeWidth={2.2} />
            {t.dashboard.publishAd}
          </Link>
        )}
      </BandHeroCard>

      {/* Recent Jobs */}
      <div className="bg-surface rounded-card shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900">
            {t.dashboard.recentAds}
          </h3>
          <Link
            href="/jobs"
            className="text-sm text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1"
          >
            {t.dashboard.viewAll}{" "}
            <ArrowRight className="w-4 h-4 rtl:-scale-x-100" />
          </Link>
        </div>
        <div className="divide-y divide-line">
          {recentJobs.length === 0 ? (
            <div className="px-6 py-8 text-center text-neutral-400 text-sm">
              {t.dashboard.noAdsYet}{" "}
              <Link
                href={canalClassique ? "/demandes/nouvelle" : "/recherche"}
                className="text-brand-600 font-medium"
              >
                {canalClassique
                  ? t.dashboard.publishAdLink
                  : t.dashboard.findTripLink}
              </Link>
            </div>
          ) : (
            recentJobs.map((job) => (
              <Link
                key={job.id}
                href={urlJob(job.id, job.is_return_trip)}
                className="flex items-center justify-between px-6 py-4 hover:bg-neutral-50 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${job.job_type === "TRANSPORT" ? "bg-blue-50 text-blue-700" : "bg-blue-50 text-blue-700"}`}
                  >
                    {job.job_type === "TRANSPORT" ? (
                      <Truck className="w-5 h-5" />
                    ) : (
                      <Package className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-neutral-900 truncate">
                      {nomTrajet(job.pickup_address, job.dropoff_address)}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {new Date(job.scheduled_time).toLocaleDateString(
                        dateLocale,
                        { day: "numeric", month: "short", year: "numeric" },
                      )}
                      {job.offer_count !== undefined &&
                        ` · ${job.offer_count} ${job.offer_count > 1 ? t.ecrans.commun.offres : t.ecrans.commun.offre}`}
                    </p>
                  </div>
                </div>
                <StatusBadge status={job.status} />
              </Link>
            ))
          )}
        </div>
      </div>
    </>
  );
}
