"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { getDashboardSummary } from "@/lib/services/dashboard";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { BarChart3, HelpCircle } from "lucide-react";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ClientDashboard } from "./ClientDashboard";
import { TransporterDashboard } from "./TransporterDashboard";
import type {
  ClientStats,
  RecentJob,
  TransporterStats,
} from "./dashboardTypes";

/* -------------------------------------------------------------------------- */
/*  Main Dashboard Page                                                       */
/* -------------------------------------------------------------------------- */

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { t, locale } = useAppI18n();
  const dateLocale = locale === "ar" ? "ar-TN" : "fr-TN";

  useEffect(() => {
    if (user?.role === "admin") {
      router.replace("/admin/dashboard");
    }
  }, [user, router]);

  const [clientStats, setClientStats] = useState<ClientStats>({
    active_jobs: 0,
    total_offers_received: 0,
    completed_jobs: 0,
    pending_offers: 0,
  });
  const [transporterStats, setTransporterStats] = useState<TransporterStats>({
    available_missions: 0,
    active_offers: 0,
    completed_jobs: 0,
    total_earnings: 0,
    verification_status: "UNVERIFIED",
    average_rating: 0,
    completion_rate: 0,
  });
  const [recentJobs, setRecentJobs] = useState<RecentJob[]>([]);
  const [loading, setLoading] = useState(true);

  const role = user?.role?.toUpperCase();
  const isClient = role === "CLIENT";
  const isTransporter = role === "TRANSPORTER";

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Use the new dedicated dashboard stats endpoint
        const data = await getDashboardSummary();

        if (data.stats) {
          if (data.role === "CLIENT") {
            setClientStats(data.stats);
          } else if (data.role === "TRANSPORTER") {
            setTransporterStats(data.stats);
          }
        }

        if (data.recent_jobs) {
          setRecentJobs(data.recent_jobs);
        }
      } catch (err) {
        console.warn(
          "[Dashboard] API error, falling back to empty state:",
          err,
        );
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(fetchDashboardData, 300);
    return () => clearTimeout(timer);
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-5 pb-10 pt-6 sm:px-6 lg:px-8">
        <DashboardSkeleton />
      </div>
    );
  }

  // Salutation nominative, portée par la carte verre du bandeau : le titre
  // d'écran est déjà rendu par l'en-tête, on ne le double pas.
  const prenom =
    user?.first_name || user?.name?.split(" ")[0] || t.dashboard.defaultUser;
  const salutation = `${t.dashboard.hello} ${prenom}`;

  return (
    <div className="stack-app mx-auto max-w-7xl px-5 pb-10 pt-12 sm:px-6 lg:px-8">
      {/* Role-specific content */}
      {isClient && (
        <ClientDashboard
          stats={clientStats}
          recentJobs={recentJobs}
          dateLocale={dateLocale}
          salutation={salutation}
        />
      )}
      {isTransporter && (
        <TransporterDashboard
          stats={transporterStats}
          recentJobs={recentJobs}
          dateLocale={dateLocale}
          salutation={salutation}
        />
      )}

      {/* Fallback */}
      {!isClient && !isTransporter && (
        <div className="bg-surface rounded-card shadow-card p-12 text-center">
          <BarChart3 className="w-12 h-12 text-neutral-300 mx-auto mb-4" />
          <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900">
            {t.dashboard.welcomeGeneric}
          </h2>
          <p className="text-neutral-500 mt-1">{t.dashboard.selectRole}</p>
        </div>
      )}
      {/* Help Center Quick Access (N5) */}
      <div className="mt-6 text-center">
        <Link
          href="/help"
          className="inline-flex items-center gap-2 text-sm text-neutral-500 hover:text-brand-600 transition-colors"
        >
          <HelpCircle className="w-4 h-4" />
          {t.dashboard.needHelp}
        </Link>
      </div>
    </div>
  );
}
