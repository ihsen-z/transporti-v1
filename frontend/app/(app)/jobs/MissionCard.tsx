"use client";

import React from "react";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import {
  Package,
  ArrowRight,
  MapPin,
  Calendar,
  Wallet,
  TrendingUp,
  MessageSquare,
  Eye,
  RotateCcw,
  Banknote,
} from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";
import type { TransporterMission } from "@/lib/services/jobs";
import { urlJob } from "@/lib/routes/jobs";
import { JOB_TYPE_CONFIG, getStatusConfig, shortAddr } from "./missionHelpers";
import { useVilles } from "@/lib/i18n/textesServeur";

/* -------------------------------------------------------------------------- */
/*  MissionCard — For transporter's assigned missions                          */
/* -------------------------------------------------------------------------- */

export const MissionCard = React.memo(function MissionCardInner({
  mission,
}: {
  mission: TransporterMission;
}) {
  const { t } = useAppI18n();
  const { ville } = useVilles();
  const typeConfig =
    JOB_TYPE_CONFIG[mission.job_type] || JOB_TYPE_CONFIG.TRANSPORT;
  const TypeIcon = typeConfig.icon;
  const typeLabel =
    mission.job_type === "MOVING"
      ? t.jobsList.typeMoving
      : t.jobsList.typeTransport;
  const statusConfig = getStatusConfig(mission.status);
  const statusLabel =
    (t.status.job as Record<string, string>)[mission.status] ?? mission.status;
  const isMuted =
    mission.status === "CANCELLED" || mission.status === "DISPUTED";

  return (
    <div
      className={`
      group bg-surface rounded-card border border-s-[3px] transition-all duration-200 p-5
      ${mission.status === "IN_PROGRESS" ? "border-s-brand-600 border-brand-600/20 hover:shadow-md hover:-translate-y-0.5" : ""}
      ${mission.status === "COMPLETED" ? "border-s-emerald-500 border-green-200 shadow-sm shadow-green-50" : ""}
      ${mission.is_return_trip ? "border-s-purple-400 border-blue-200" : ""}
      ${isMuted ? "border-s-neutral-300 border-neutral-200 opacity-70 hover:opacity-100" : ""}
      ${!mission.is_return_trip && mission.status !== "IN_PROGRESS" && mission.status !== "COMPLETED" && !isMuted ? "border-s-amber-400 border-neutral-100 hover:shadow-md hover:-translate-y-0.5" : ""}
    `}
    >
      {/* Header: Route + Status */}
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex-1 min-w-0">
          {/* Return trip badge */}
          {mission.is_return_trip && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 mb-2">
              <RotateCcw className="w-3 h-3" />
              {t.jobsList.returnTripBadge}
            </span>
          )}

          {/* Route */}
          <div
            className="flex items-center gap-2 text-sm text-neutral-700 mb-1.5"
            title={`${mission.pickup_address} → ${mission.dropoff_address}`}
          >
            <MapPin className="w-4 h-4 text-brand-600 flex-shrink-0" />
            <span className="truncate font-medium">
              {ville(shortAddr(mission.pickup_address))}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-neutral-300 flex-shrink-0 rtl:-scale-x-100" />
            <span className="truncate font-medium">
              {ville(shortAddr(mission.dropoff_address))}
            </span>
          </div>

          {/* Meta */}
          <div className="flex items-center gap-3 text-xs text-neutral-400">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {formatDate(mission.scheduled_time, undefined, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${typeConfig.className}`}
            >
              <TypeIcon className="w-3 h-3" />
              {typeLabel}
            </span>
            {!mission.is_return_trip && mission.client_name && (
              <span className="text-neutral-400">
                {interpolate(t.jobsList.client, { name: mission.client_name })}
              </span>
            )}
          </div>
        </div>

        {/* Status Badge */}
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border flex-shrink-0 ${statusConfig.bgColor} ${statusConfig.color}`}
        >
          {statusLabel}
        </span>
      </div>

      {/* Price breakdown — only for non-return-trip missions */}
      {!mission.is_return_trip && mission.offer_price > 0 && (
        <div className="bg-neutral-50 rounded-xl p-3.5 mb-3 border border-line">
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-neutral-400 mb-1">
                <Banknote className="w-3 h-3" />
                <p className="text-[10px] font-medium uppercase tracking-wider">
                  {t.jobsList.acceptedPrice}
                </p>
              </div>
              <p className="text-sm font-bold text-neutral-900">
                {mission.offer_price.toFixed(0)}{" "}
                <span className="text-xs font-medium text-neutral-500">
                  {t.jobsList.tnd}
                </span>
              </p>
            </div>
            <div className="border-x border-neutral-200 text-center">
              <div className="flex items-center justify-center gap-1 text-neutral-400 mb-1">
                <TrendingUp className="w-3 h-3" />
                <p className="text-[10px] font-medium uppercase tracking-wider">
                  {t.jobsList.commission}
                </p>
              </div>
              <p className="text-sm font-semibold text-error-500">
                -{mission.offer_commission.toFixed(0)}{" "}
                <span className="text-xs font-normal">{t.jobsList.tnd}</span>
              </p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-green-500 mb-1">
                <Wallet className="w-3 h-3" />
                <p className="text-[10px] font-medium uppercase tracking-wider">
                  {t.jobsList.netGain}
                </p>
              </div>
              <p className="text-sm font-bold text-green-600">
                {mission.offer_price_net.toFixed(0)}{" "}
                <span className="text-xs font-medium">{t.jobsList.tnd}</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Capacity info for return trips */}
      {mission.is_return_trip && mission.available_capacity && (
        <div className="flex items-center gap-2 mb-3 px-3 py-2 bg-blue-50 rounded-xl border border-blue-100">
          <Package className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
          <p className="text-xs text-blue-700 font-medium">
            {mission.available_capacity}
          </p>
        </div>
      )}

      {/* Footer: Actions */}
      <div className="flex items-center justify-end gap-1.5">
        <Link
          href={urlJob(mission.id, mission.is_return_trip)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-white hover:bg-brand-600 px-3 py-1.5 rounded-lg transition-all duration-200 border border-brand-600/20 hover:border-brand-600"
        >
          <Eye className="w-3.5 h-3.5" />
          {t.jobsList.details}
        </Link>

        {mission.status === "IN_PROGRESS" && (
          <Link
            href="/messages"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 hover:text-on-bright hover:bg-green-500 px-3 py-1.5 rounded-lg transition-all duration-200 border border-green-200 hover:border-green-500"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {t.jobsList.messages}
          </Link>
        )}
      </div>
    </div>
  );
});
