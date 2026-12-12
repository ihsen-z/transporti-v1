"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { formatTND } from "@/lib/format";
import {
  Search,
  Loader2,
  Clock,
  CheckCircle,
  ArrowRight,
  Wallet,
  RotateCcw,
  FileText,
  RefreshCw,
} from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { getTransporterMissions } from "@/lib/services/jobs";
import { getTransporterStats } from "@/lib/services/stats";
import { useToast } from "@/components/ui/Toast";
import Pagination, { paginateArray } from "@/components/ui/Pagination";
import type { TransporterMission } from "@/lib/services/jobs";
import { useCanalClassiqueOuvert } from "@/hooks/usePlatformConfig";
import { MissionCard } from "./MissionCard";
import { StatCard } from "./StatCard";
import { MISSION_TABS, type MissionFilter } from "./missionHelpers";

/* -------------------------------------------------------------------------- */
/*  TransporterMissionsView — The new Mes Missions page                       */
/* -------------------------------------------------------------------------- */

export function TransporterMissionsView() {
  const { t } = useAppI18n();
  const canalClassique = useCanalClassiqueOuvert();
  const { showToast } = useToast();
  const [missions, setMissions] = useState<TransporterMission[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // B2 — K4 (gains confirmés = escrow libéré) depuis la source unique
  const [confirmedEarnings, setConfirmedEarnings] = useState<number | null>(
    null,
  );
  const [activeTab, setActiveTab] = useState<MissionFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  const fetchMissions = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setRefreshing(true);
        // getTransporterMissions existait dans lib/services/jobs.ts sans
        // aucun appelant : cet ecran refaisait l'appel en ligne.
        setMissions((await getTransporterMissions()).data);
        // K4 vient de l'endpoint canonique (contrat stats.py), non bloquant.
        void getTransporterStats().then((s) =>
          setConfirmedEarnings(
            s ? (s.earnings_total ?? s.earnings_confirmed) : null,
          ),
        );
      } catch (e) {
        console.error("Failed to fetch missions:", e);
        if (!silent) showToast("error", t.jobsList.loadError);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast, t],
  );

  useEffect(() => {
    fetchMissions();
  }, [fetchMissions]);

  // Filter
  const filtered = useMemo(() => {
    let list = missions;

    // Tab filter
    if (activeTab === "UPCOMING")
      list = list.filter((m) => m.status === "MATCHED");
    else if (activeTab === "IN_PROGRESS")
      list = list.filter((m) => m.status === "IN_PROGRESS");
    else if (activeTab === "COMPLETED")
      list = list.filter((m) => m.status === "COMPLETED");

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (m) =>
          m.pickup_address.toLowerCase().includes(q) ||
          m.dropoff_address.toLowerCase().includes(q) ||
          m.client_name.toLowerCase().includes(q),
      );
    }

    return list;
  }, [missions, activeTab, searchQuery]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery]);

  const paginatedMissions = paginateArray(filtered, currentPage, PAGE_SIZE);

  // Stats
  // MATCHED est desormais compte par « A venir » : le laisser ici ferait
  // compter deux fois la meme mission entre les deux onglets.
  const inProgressCount = missions.filter(
    (m) => m.status === "IN_PROGRESS",
  ).length;
  const completedCount = missions.filter(
    (m) => m.status === "COMPLETED",
  ).length;
  const upcomingCount = missions.filter((m) => m.status === "MATCHED").length;
  // Local fallback only — the card prefers K4 (earnings_confirmed) from the
  // canonical stats endpoint (B2).
  const totalEarnings = missions
    .filter((m) => m.status === "COMPLETED" && !m.is_return_trip)
    .reduce((sum, m) => sum + m.offer_price_net, 0);

  if (loading) {
    return (
      <div className="p-6 lg:p-8 max-w-4xl mx-auto">
        <div className="mb-8">
          <p className="text-[14px] text-ink-500">{t.jobsList.loading}</p>
        </div>
        <div className="flex items-center justify-center py-20">
          <div className="w-16 h-16 bg-brand-600/5 rounded-2xl flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto">
      {/* Header — empilé sur mobile : côte à côte, le bouton était écrasé
          sur trois lignes par le texte d'introduction. */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[14px] text-ink-500">{t.jobsList.subtitle}</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/retours/nouveau"
            className="inline-flex min-h-[44px] flex-1 justify-center sm:flex-none items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-all hover:shadow-md hover:-translate-y-0.5"
          >
            <RotateCcw className="w-4 h-4" />
            {t.jobsList.proposeReturnTrip}
          </Link>
          <button
            onClick={() => fetchMissions()}
            disabled={refreshing}
            className="p-2.5 text-neutral-400 hover:text-brand-600 hover:bg-brand-600/5 rounded-xl transition-all disabled:opacity-50 group"
            title={t.jobsList.refresh}
          >
            <RefreshCw
              className={`w-5 h-5 group-hover:rotate-180 transition-transform duration-500 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <StatCard
          icon={FileText}
          label={t.jobsList.statTotal}
          value={String(missions.length)}
          iconColor="bg-blue-50 text-blue-700"
          valueColor="text-neutral-900"
        />
        <StatCard
          icon={Clock}
          label={t.jobsList.statInProgress}
          value={String(inProgressCount)}
          iconColor="bg-warning-100 text-warning-600"
          valueColor="text-warning-600"
        />
        <StatCard
          icon={CheckCircle}
          label={t.jobsList.statCompleted}
          value={String(completedCount)}
          iconColor="bg-green-100 text-green-600"
          valueColor="text-green-600"
        />
        <StatCard
          icon={Wallet}
          label={t.jobsList.statEarnings}
          value={formatTND(confirmedEarnings ?? totalEarnings)}
          iconColor="bg-green-100 text-green-600"
          valueColor="text-green-700"
          highlight
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-brand-600/[0.03] rounded-2xl p-1.5 mb-4 overflow-x-auto">
        {MISSION_TABS.map((tab) => {
          const count =
            tab.id === "ALL"
              ? missions.length
              : tab.id === "UPCOMING"
                ? upcomingCount
                : tab.id === "IN_PROGRESS"
                  ? inProgressCount
                  : completedCount;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
                isActive
                  ? "bg-white text-brand-600 shadow-sm ring-1 ring-brand-600/10"
                  : count === 0
                    ? "text-neutral-300 hover:text-neutral-400 hover:bg-white/30"
                    : "text-neutral-500 hover:text-neutral-700 hover:bg-white/50"
              }`}
            >
              <tab.icon
                className={`w-4 h-4 ${isActive ? "text-brand-600" : ""}`}
              />
              {tab.id === "ALL"
                ? t.jobsList.tabAll
                : tab.id === "UPCOMING"
                  ? t.jobsList.tabUpcoming
                  : tab.id === "IN_PROGRESS"
                    ? t.jobsList.tabInProgress
                    : t.jobsList.tabCompleted}
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded-full font-bold ${
                  isActive
                    ? "bg-accent-500/10 text-accent-600"
                    : count === 0
                      ? "bg-neutral-100 text-neutral-300"
                      : "bg-neutral-200/70 text-neutral-500"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={t.jobsList.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-white border border-neutral-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-700/20 focus:border-brand-600 outline-none transition-all"
          />
        </div>
      </div>

      {/* Mission List */}
      <div className="flex flex-col gap-3">
        {filtered.length === 0 ? (
          <div className="text-center py-20 bg-surface rounded-card shadow-card shadow-sm">
            <div className="relative w-20 h-20 mx-auto mb-5">
              <div className="absolute inset-0 bg-blue-50 rounded-2xl rotate-6" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Search className="w-10 h-10 text-brand-600 -rotate-6" />
              </div>
            </div>
            <p className="text-neutral-700 font-semibold mb-1">
              {t.jobsList.emptyMissionsTitle}
            </p>
            <p className="text-sm text-neutral-400 max-w-md mx-auto">
              {canalClassique
                ? t.jobsList.emptyMissionsDesc
                : t.jobsList.emptyMissionsDescReturn}
            </p>
            <div className="flex gap-3 justify-center mt-5">
              {/* Canal classique fermé : demandes reçues au lieu du fil. */}
              <Link
                href={canalClassique ? "/demandes" : "/demandes-recues"}
                className="inline-flex items-center gap-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 px-5 py-2.5 rounded-xl transition-all hover:shadow-md hover:-translate-y-0.5"
              >
                {canalClassique
                  ? t.jobsList.findMission
                  : t.jobsList.viewReceivedRequests}
                <ArrowRight className="w-4 h-4 rtl:-scale-x-100" />
              </Link>
              {/* La publication d'un retour vit sur /retours/nouveau depuis
                  T1.3 : cet ecran ne porte plus que les missions executees. */}
              <Link
                href="/retours/nouveau"
                className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-5 py-2.5 rounded-xl transition-all border border-blue-200"
              >
                <RotateCcw className="w-4 h-4" />
                {t.jobsList.proposeTrip}
              </Link>
            </div>
          </div>
        ) : (
          paginatedMissions.map((mission, index) => (
            <div
              key={mission.id}
              className="animate-fade-in-up"
              // Cascade du système : 40 ms par carte, plafonnée à la sixième.
              style={{ animationDelay: `${Math.min(index, 5) * 40}ms` }}
            >
              <MissionCard mission={mission} />
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      <Pagination
        currentPage={currentPage}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
      />
    </div>
  );
}
