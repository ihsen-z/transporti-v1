"use client";

import Link from "next/link";
import StatusBadge from "@/components/ui/StatusBadge";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";
import { formatTND } from "@/lib/format";
import {
  Truck,
  Package,
  Search,
  Star,
  ShieldCheck,
  TrendingUp,
  ArrowRight,
  AlertCircle,
  RotateCcw,
} from "lucide-react";
import OnboardingWizard from "@/components/onboarding/OnboardingWizard";
import ReturnsHubSection from "@/components/dashboard/ReturnsHubSection";
import {
  BandHeroCard,
  HeroFigure,
  StatTile,
  StatTileGrid,
} from "@/components/dashboard/BandHeroCard";
import { useCanalClassiqueOuvert } from "@/hooks/usePlatformConfig";
import { urlJob } from "@/lib/routes/jobs";
import type { RecentJob, TransporterStats } from "./dashboardTypes";
import { useVilles } from "@/lib/i18n/textesServeur";

/* -------------------------------------------------------------------------- */
/*  TRANSPORTER Dashboard                                                     */
/* -------------------------------------------------------------------------- */

export function TransporterDashboard({
  stats,
  recentJobs,
  dateLocale,
  salutation,
}: {
  stats: TransporterStats;
  recentJobs: RecentJob[];
  dateLocale: string;
  salutation: string;
}) {
  const { trajet: nomTrajet } = useVilles();
  const { t } = useAppI18n();
  // Canal classique fermé (défaut tant que le serveur n'a pas répondu) :
  // aucune invitation à publier une demande ni à parcourir le fil classique.
  const canalClassique = useCanalClassiqueOuvert();
  return (
    <>
      {/* Onboarding Wizard — shown only on first visits */}
      <OnboardingWizard />

      {/* Verification Banner */}
      {stats.verification_status !== "VERIFIED" && (
        <div className="flex items-start gap-3 rounded-tile bg-warning-50 p-4 sm:p-5">
          <AlertCircle
            className="mt-0.5 h-5 w-5 flex-shrink-0 text-warning-600"
            strokeWidth={2}
          />
          <div className="flex flex-col gap-1">
            <h3 className="text-[15px] font-bold text-warning-800">
              {t.dashboard.verificationRequired}
            </h3>
            <p className="text-[13px] leading-[1.5] text-warning-700">
              {t.dashboard.verificationRequiredDesc}
            </p>
            <Link
              href="/documents"
              className="mt-1 inline-flex items-center gap-1 text-[13px] font-bold text-warning-800 underline-offset-4 hover:underline"
            >
              {t.dashboard.completeVerification}{" "}
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
            </Link>
          </div>
        </div>
      )}

      {/* Carte verre chevauchant le bandeau : gains en chiffre héro, puis les
          quatre indicateurs du transporteur. Le remplissage porte une jauge —
          verte quand elle est bonne, orange quand elle est à améliorer. */}
      <BandHeroCard>
        <p className="text-[13px] font-semibold text-on-blue-300">
          {salutation}
        </p>

        <HeroFigure
          label={t.dashboard.totalEarnings}
          value={formatTND(stats.total_earnings)}
        />

        <StatTileGrid>
          <StatTile
            label={t.dashboard.availableMissions}
            value={stats.available_missions}
          />
          <StatTile
            label={t.dashboard.activeOffersLabel}
            value={stats.active_offers}
          />
          <StatTile
            label={t.dashboard.completedMissionsLabel}
            value={stats.completed_jobs}
          />
          <StatTile
            label={t.dashboard.completionRateLabel}
            value={
              stats.completion_rate != null ? `${stats.completion_rate}%` : "—"
            }
            gauge={stats.completion_rate ?? 0}
            tone={(stats.completion_rate ?? 0) >= 80 ? "good" : "warn"}
          />
        </StatTileGrid>

        <div className="flex flex-col gap-3 sm:flex-row">
          {/* Canal classique fermé : plus de fil de demandes à parcourir,
              le transporteur traite les demandes reçues sur ses retours. */}
          <Link
            href={canalClassique ? "/demandes" : "/demandes-recues"}
            className="btn-base btn-secondary flex-1"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={2.2} />
            {canalClassique
              ? t.dashboard.browseMissions
              : t.dashboard.viewReceivedRequests}
          </Link>
          <Link
            href="/retours/nouveau"
            className="btn-base btn-ghost-on-blue flex-1"
          >
            <RotateCcw className="h-[18px] w-[18px]" strokeWidth={2.2} />
            {t.dashboard.proposeReturnTrip}
          </Link>
        </div>
      </BandHeroCard>

      {/* T1.1 — le hub passe de « mes missions » à « mes retours ». Placé
          au-dessus des indicateurs de missions : le pivot fait du retour la
          racine du transporteur, pas une rubrique parmi d'autres (IA-2).
          Au-dessus de la bannière de vérification, en cohérence avec la
          décision 4 : publier un retour ne demande pas d'être déjà vérifié,
          et bloquer l'amorçage de l'inventaire tarirait la promesse client. */}
      <ReturnsHubSection
        kmValorises={stats.km_transformed}
        tauxRemplissage={stats.fill_rate}
      />

      {/* Performance + Recent Missions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Performance Card */}
        <div className="bg-surface rounded-card shadow-card p-6">
          <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-6">
            {t.dashboard.performance}
          </h3>
          <div className="flex flex-col gap-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm text-neutral-600">
                  <Star className="w-4 h-4 text-warning-500" />{" "}
                  {t.dashboard.avgRating}
                </div>
                <span className="text-[17px] font-extrabold tracking-heading text-ink-900">
                  {stats.average_rating != null
                    ? `${stats.average_rating}/5`
                    : "—"}
                </span>
              </div>
              <div className="w-full bg-neutral-100 rounded-full h-2">
                <div
                  className="bg-warning-500 h-2 rounded-full transition-all"
                  style={{
                    width: `${((stats.average_rating ?? 0) / 5) * 100}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm text-neutral-600">
                  <TrendingUp className="w-4 h-4 text-green-500" />{" "}
                  {t.dashboard.completionRateLabel}
                </div>
                <span className="text-[17px] font-extrabold tracking-heading text-ink-900">
                  {stats.completion_rate != null
                    ? `${stats.completion_rate}%`
                    : "—"}
                </span>
              </div>
              <div className="w-full bg-neutral-100 rounded-full h-2">
                <div
                  className="bg-accent-500 h-2 rounded-full transition-all"
                  style={{ width: `${stats.completion_rate ?? 0}%` }}
                />
              </div>
            </div>
            {/* K12 (pivot) — remplissage des trajets retour */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm text-neutral-600">
                  <RotateCcw className="w-4 h-4 text-blue-600" />{" "}
                  {t.dashboard.fillRateLabel}
                </div>
                <span className="text-[17px] font-extrabold tracking-heading text-ink-900">
                  {stats.fill_rate != null ? `${stats.fill_rate}%` : "—"}
                </span>
              </div>
              <div className="w-full bg-neutral-100 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all"
                  style={{ width: `${stats.fill_rate ?? 0}%` }}
                />
              </div>
              <p className="text-xs text-neutral-400 mt-1.5">
                {interpolate(t.dashboard.fillRateDetail, {
                  filled: stats.return_trips_filled ?? 0,
                  published: stats.return_trips_published ?? 0,
                })}
                {" · "}
                {interpolate(t.dashboard.kmTransformed, {
                  km: Math.round(stats.km_transformed ?? 0),
                })}
              </p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-line">
              <div className="flex items-center gap-2 text-sm text-neutral-600">
                <ShieldCheck className="w-4 h-4 text-brand-600" />{" "}
                {t.dashboard.verificationStatus}
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                  stats.verification_status === "VERIFIED"
                    ? "bg-green-50 text-green-700"
                    : "bg-warning-50 text-warning-700"
                }`}
              >
                {stats.verification_status === "VERIFIED"
                  ? t.dashboard.verified
                  : t.dashboard.pending}
              </span>
            </div>
          </div>
        </div>

        {/* Recent Missions */}
        <div className="lg:col-span-2 bg-surface rounded-card shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-line flex items-center justify-between">
            <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900">
              {t.dashboard.recentMissions}
            </h3>
            <Link
              href="/jobs"
              className="text-sm text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1"
            >
              {t.dashboard.viewAllMissions}{" "}
              <ArrowRight className="w-4 h-4 rtl:-scale-x-100" />
            </Link>
          </div>
          <div className="divide-y divide-line">
            {recentJobs.length === 0 ? (
              <div className="px-6 py-8 text-center text-neutral-400 text-sm">
                {t.dashboard.noRecentMissions}{" "}
                <Link
                  href={canalClassique ? "/demandes" : "/retours/nouveau"}
                  className="text-brand-600 font-medium"
                >
                  {canalClassique
                    ? t.dashboard.browseMissionsLink
                    : t.dashboard.proposeReturnTripLink}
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
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={job.status} />
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}
