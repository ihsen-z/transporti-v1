"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { getMyDisputes, type Dispute } from "@/lib/services/disputes";
import { formatDate as formatDateI18n } from "@/lib/format";
import { AlertTriangle, Plus, Scale, ChevronRight } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { urlJob } from "@/lib/routes/jobs";
import { CreateDisputeModal } from "./CreateDisputeModal";
import { getReasonLabels, getStatusConfig } from "./disputeLabels";

/* -------------------------------------------------------------------------- */
/*  Disputes Page                                                             */
/* -------------------------------------------------------------------------- */

export default function DisputesPage() {
  const { t: allT } = useAppI18n();
  const t = allT.disputes;
  const statusConfig = getStatusConfig(t);
  const reasonLabels = getReasonLabels(t);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [missionInitiale, setMissionInitiale] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Depuis le détail d'une mission : /litiges?job=12 ouvre le formulaire dessus.
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("job"));
    if (!Number.isInteger(id) || id <= 0) return;
    setMissionInitiale(id);
    setShowModal(true);
  }, []);

  const fetchDisputes = useCallback(async () => {
    setLoading(true);
    try {
      setDisputes(await getMyDisputes());
    } catch (err) {
      console.error("Error fetching disputes:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDisputes();
  }, [fetchDisputes]);

  const filteredDisputes =
    statusFilter === "ALL"
      ? disputes
      : disputes.filter((d) => d.status === statusFilter);

  const formatDate = (dateStr: string) =>
    formatDateI18n(dateStr, undefined, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  // ✅ P1-03: Added REJECTED tab
  const tabs = [
    { id: "ALL", label: t.all, count: disputes.length },
    {
      id: "OPEN",
      label: t.open,
      count: disputes.filter((d) => d.status === "OPEN").length,
    },
    {
      id: "INVESTIGATING",
      label: t.inProgress,
      count: disputes.filter((d) => d.status === "INVESTIGATING").length,
    },
    {
      id: "RESOLVED",
      label: t.resolved,
      count: disputes.filter((d) => d.status === "RESOLVED").length,
    },
    {
      id: "REJECTED",
      label: t.rejected,
      count: disputes.filter((d) => d.status === "REJECTED").length,
    },
  ];

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-[21px] font-extrabold tracking-heading text-ink-900">
            {t.pageTitle}
          </h2>
          <p className="text-neutral-500 mt-1 text-sm">{t.pageSubtitle}</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-5 py-3 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700 transition-all hover:shadow-lg"
        >
          <Plus className="w-5 h-5" />
          {t.newDispute}
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
              statusFilter === tab.id
                ? "bg-brand-600 text-white shadow-sm"
                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            {tab.label}
            {tab.count > 0 && (
              <span
                className={`ms-1.5 px-1.5 py-0.5 rounded-full text-xs ${
                  statusFilter === tab.id
                    ? "bg-white/20 text-white"
                    : "bg-neutral-200 text-neutral-500"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Disputes List */}
      {loading ? (
        <div className="flex flex-col gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-28 rounded-card" />
          ))}
        </div>
      ) : filteredDisputes.length === 0 ? (
        <div className="bg-surface rounded-card shadow-card p-12 text-center">
          <div className="w-16 h-16 bg-neutral-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Scale className="w-8 h-8 text-neutral-300" />
          </div>
          <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-2">
            {statusFilter === "ALL" ? t.noDisputes : t.noDisputesInCategory}
          </h3>
          <p className="text-neutral-500 text-sm mb-6">
            {statusFilter === "ALL" ? t.noDisputesDesc : t.tryChangeFilter}
          </p>
          {statusFilter === "ALL" && (
            <button
              onClick={() => setShowModal(true)}
              className="text-sm text-brand-600 font-medium hover:text-brand-700"
            >
              {t.openDisputeLink}
            </button>
          )}
        </div>
      ) : (
        <div className="stagger flex flex-col gap-3">
          {filteredDisputes.map((dispute) => {
            const config = statusConfig[dispute.status] || statusConfig.OPEN;
            const StatusIcon = config.icon;

            return (
              <div
                key={dispute.id}
                className="bg-surface rounded-card shadow-card p-5 hover-lift group"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${config.bgColor}`}
                    >
                      <StatusIcon className={`w-5 h-5 ${config.color}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[14px] font-bold text-ink-900">
                          {reasonLabels[dispute.reason] || dispute.reason}
                        </h3>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-full border ${config.bgColor} ${config.color}`}
                        >
                          {config.label}
                        </span>
                      </div>

                      {/* ✅ P1-02: Clickable job link + P2-04: Show addresses */}
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <Link
                          href={urlJob(
                            dispute.job,
                            dispute.job_summary?.is_return_trip,
                          )}
                          className="text-xs text-brand-600 hover:text-brand-700 font-medium hover:underline"
                        >
                          {t.missionLabel} #{dispute.job}
                        </Link>
                        <span className="text-xs text-neutral-300">·</span>
                        {dispute.job_summary?.pickup &&
                          dispute.job_summary?.dropoff && (
                            <span className="text-xs text-neutral-500">
                              {dispute.job_summary.pickup.split(",")[0]} →{" "}
                              {dispute.job_summary.dropoff.split(",")[0]}
                            </span>
                          )}
                        <span className="text-xs text-neutral-300">·</span>
                        <span className="text-xs text-neutral-400">
                          {formatDate(dispute.created_at)}
                        </span>
                      </div>

                      <p className="text-sm text-neutral-600 mt-2 line-clamp-2">
                        {dispute.description}
                      </p>

                      {/* Resolution */}
                      {dispute.resolution_notes && (
                        <div
                          className={`mt-3 p-3 rounded-lg border ${
                            dispute.status === "RESOLVED"
                              ? "bg-green-50 border-green-200"
                              : "bg-error-50 border-error-200"
                          }`}
                        >
                          <p
                            className={`text-xs font-medium mb-0.5 ${
                              dispute.status === "RESOLVED"
                                ? "text-green-800"
                                : "text-error-700"
                            }`}
                          >
                            {dispute.status === "RESOLVED"
                              ? t.resolution
                              : t.rejectionReason}
                          </p>
                          <p
                            className={`text-xs ${
                              dispute.status === "RESOLVED"
                                ? "text-green-700"
                                : "text-error-700"
                            }`}
                          >
                            {dispute.resolution_notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ✅ P1-02: Link to job detail */}
                  <Link
                    href={urlJob(
                      dispute.job,
                      dispute.job_summary?.is_return_trip,
                    )}
                    className="flex-shrink-0 p-2 text-neutral-300 hover:text-brand-600 hover:bg-brand-600/5 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                    title={t.seeMission}
                  >
                    <ChevronRight className="w-5 h-5 rtl:-scale-x-100" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Info Box */}
      <div className="mt-8 bg-brand-600/5 border border-brand-600/10 rounded-2xl p-6">
        <h3 className="font-semibold text-neutral-900 mb-2 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-brand-600" />
          {t.howItWorks}
        </h3>
        <ul className="text-sm text-neutral-600 flex flex-col gap-2 ms-7">
          <li className="list-disc">{t.how1}</li>
          <li className="list-disc">{t.how2}</li>
          <li className="list-disc">{t.how3}</li>
          <li className="list-disc">{t.how4}</li>
        </ul>
      </div>

      {/* Create Modal */}
      {showModal && (
        <CreateDisputeModal
          onClose={() => setShowModal(false)}
          onCreated={fetchDisputes}
          missionInitiale={missionInitiale}
        />
      )}
    </div>
  );
}
