import React from "react";
import Link from "next/link";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";
import { formatTND, formatDate } from "@/lib/format";
import {
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Eye,
  Undo2,
  MapPin,
  Calendar,
  Package,
  Truck,
  Home,
  MessageCircle,
  ArrowRight,
  Banknote,
  Percent,
  Wallet,
  Loader2,
} from "lucide-react";
import { urlJob } from "@/lib/routes/jobs";
import { useVilles } from "@/lib/i18n/textesServeur";

/* -------------------------------------------------------------------------- */
/*  OfferStatusCard — Premium card for transporter's offer tracking (V4)      */
/*  V4 (Sprint 1 — A5): formatTND everywhere + full i18n (fr/ar)              */
/* -------------------------------------------------------------------------- */

interface OfferStatusCardProps {
  offer: {
    id: number;
    job_id: number;
    job_pickup: string;
    job_dropoff: string;
    job_type: "TRANSPORT" | "MOVING" | "DELIVERY";
    job_date: string;
    /** Nature du job — construit son URL canonique sans le recharger. */
    job_is_return_trip?: boolean;
    price: number;
    price_net: number;
    commission_amount: number;
    commission_rate: number;
    status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED" | "WITHDRAWN";
    valid_until: string;
    message?: string;
    client_name?: string;
  };
  /** Full un-truncated addresses for tooltip */
  fullPickup?: string;
  fullDropoff?: string;
  /** FIX #1: Now called without offerId — parent manages the modal target */
  onWithdraw?: () => void;
  isWithdrawing?: boolean;
}

const STATUS_STYLES = {
  PENDING: {
    color: "bg-warning-50 text-warning-700 border-warning-200",
    dotColor: "bg-amber-400",
    borderAccent: "border-s-amber-400",
    icon: Clock,
  },
  ACCEPTED: {
    color: "bg-green-50 text-green-700 border-green-200",
    dotColor: "bg-green-500",
    borderAccent: "border-s-emerald-500",
    icon: CheckCircle,
  },
  REJECTED: {
    color: "bg-error-50 text-error-700 border-error-200",
    dotColor: "bg-red-400",
    borderAccent: "border-s-red-400",
    icon: XCircle,
  },
  EXPIRED: {
    color: "bg-neutral-100 text-neutral-500 border-neutral-200",
    dotColor: "bg-neutral-400",
    borderAccent: "border-s-neutral-300",
    icon: AlertCircle,
  },
  WITHDRAWN: {
    color: "bg-neutral-100 text-neutral-500 border-neutral-200",
    dotColor: "bg-neutral-400",
    borderAccent: "border-s-neutral-300",
    icon: Undo2,
  },
};

const JOB_TYPE_STYLES = {
  TRANSPORT: {
    icon: Truck,
    className: "bg-blue-50 text-blue-700",
  },
  MOVING: {
    icon: Home,
    className: "bg-blue-50 text-blue-700",
  },
  DELIVERY: {
    icon: Package,
    className: "bg-blue-50 text-blue-700",
  },
};

function OfferStatusCardInner({
  offer,
  fullPickup,
  fullDropoff,
  onWithdraw,
  isWithdrawing,
}: OfferStatusCardProps) {
  const { ville } = useVilles();
  const { t: allT } = useAppI18n();
  const t = allT.offerStatusCard;

  const statusLabels: Record<string, string> = {
    PENDING: t.statusPending,
    ACCEPTED: t.statusAccepted,
    REJECTED: t.statusRejected,
    EXPIRED: t.statusExpired,
    WITHDRAWN: t.statusWithdrawn,
  };
  const typeLabels: Record<string, string> = {
    TRANSPORT: t.typeTransport,
    MOVING: t.typeMoving,
    DELIVERY: t.typeDelivery,
  };

  const typeStyle =
    JOB_TYPE_STYLES[offer.job_type] || JOB_TYPE_STYLES.TRANSPORT;
  const TypeIcon = typeStyle.icon;

  // FIX #5: Use price_net and commission_amount directly from API
  const commissionAmount = offer.commission_amount;
  const netEarning = offer.price_net;

  // Countdown for pending offers
  const deadline = new Date(offer.valid_until);
  const now = new Date();
  const msLeft = deadline.getTime() - now.getTime();
  const hoursLeft = Math.max(0, Math.floor(msLeft / (1000 * 60 * 60)));
  const isUrgent = hoursLeft < 6 && offer.status === "PENDING";
  // FIX #3: Also detect if offer has expired but status wasn't updated yet
  const isExpiredLocally = offer.status === "PENDING" && msLeft <= 0;
  const effectiveStatus = isExpiredLocally ? "EXPIRED" : offer.status;
  const effectiveStyle = isExpiredLocally
    ? STATUS_STYLES.EXPIRED
    : STATUS_STYLES[offer.status];
  const EffectiveIcon = effectiveStyle.icon;

  const isMuted =
    effectiveStatus === "REJECTED" ||
    effectiveStatus === "EXPIRED" ||
    effectiveStatus === "WITHDRAWN";

  return (
    <div
      className={`
        group bg-surface rounded-card border border-s-[3px] transition-all duration-200
        ${effectiveStyle.borderAccent}
        ${
          effectiveStatus === "ACCEPTED"
            ? "border-green-200 shadow-sm shadow-green-50 hover:shadow-md hover:shadow-green-100/50"
            : isMuted
              ? "border-neutral-200 opacity-70 hover:opacity-100"
              : "border-neutral-100 hover:shadow-md hover:-translate-y-0.5"
        }
        p-5
      `}
    >
      {/* Header: Route + Status */}
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex-1 min-w-0">
          {/* Route */}
          <div
            className="flex items-center gap-2 text-sm text-neutral-700 mb-1.5"
            title={
              fullPickup && fullDropoff
                ? `${fullPickup} → ${fullDropoff}`
                : undefined
            }
          >
            <MapPin className="w-4 h-4 text-brand-600 flex-shrink-0" />
            <span className="truncate font-medium">
              {ville(offer.job_pickup)}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-neutral-300 flex-shrink-0 rtl:-scale-x-100" />
            <span className="truncate font-medium">
              {ville(offer.job_dropoff)}
            </span>
          </div>

          {/* Meta: Date + Type */}
          <div className="flex items-center gap-3 text-xs text-neutral-400">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {formatDate(offer.job_date)}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${typeStyle.className}`}
            >
              <TypeIcon className="w-3 h-3" />
              {typeLabels[offer.job_type] || offer.job_type}
            </span>
            {offer.client_name && effectiveStatus !== "ACCEPTED" && (
              <span className="text-neutral-400">
                {interpolate(t.forClient, { name: offer.client_name })}
              </span>
            )}
          </div>
        </div>

        {/* Status Badge — FIX #3: use effective status for expired */}
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border flex-shrink-0 ${effectiveStyle.color}`}
        >
          <EffectiveIcon className="w-3.5 h-3.5" />
          {statusLabels[effectiveStatus] || effectiveStatus}
        </span>
      </div>

      {/* Show transporter's message if present */}
      {offer.message && (
        <div className="flex items-start gap-2 mb-3 px-3 py-2.5 bg-neutral-50 rounded-xl border border-line">
          <MessageCircle className="w-3.5 h-3.5 text-neutral-400 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-neutral-500 line-clamp-2 italic leading-relaxed">
            &ldquo;{offer.message}&rdquo;
          </p>
        </div>
      )}

      {/* Price breakdown — stored amounts, single money format (A5) */}
      <div className="bg-neutral-50 rounded-xl p-3.5 mb-3 border border-line">
        <div className="grid grid-cols-3 gap-3">
          {/* Net (what the transporter receives) — first: it's THE number */}
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 text-green-500 mb-1">
              <Wallet className="w-3 h-3" />
              <p className="text-[10px] font-medium uppercase tracking-wider">
                {t.netEarning}
              </p>
            </div>
            <p className="text-sm font-bold text-green-600">
              {formatTND(netEarning)}
            </p>
          </div>

          {/* Commission */}
          <div className="border-x border-neutral-200 text-center">
            <div className="flex items-center justify-center gap-1 text-neutral-400 mb-1">
              <Percent className="w-3 h-3" />
              <p className="text-[10px] font-medium uppercase tracking-wider">
                {t.commission}
              </p>
            </div>
            <p className="text-sm font-semibold text-neutral-600">
              +{formatTND(commissionAmount)}
            </p>
          </div>

          {/* Client total */}
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 text-neutral-400 mb-1">
              <Banknote className="w-3 h-3" />
              <p className="text-[10px] font-medium uppercase tracking-wider">
                {t.clientTotal}
              </p>
            </div>
            <p className="text-sm font-bold text-neutral-900">
              {formatTND(offer.price)}
            </p>
          </div>
        </div>
      </div>

      {/* Footer: Countdown / Client info / Actions */}
      <div className="flex items-center justify-between">
        <div>
          {/* FIX #3: Show expired label for locally detected expired offers */}
          {effectiveStatus === "PENDING" && (
            <div
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg ${
                isUrgent
                  ? "text-error-600 bg-error-50 font-semibold"
                  : "text-warning-600 bg-warning-50 font-medium"
              }`}
            >
              <Clock
                className={`w-3.5 h-3.5 ${isUrgent ? "animate-pulse" : ""}`}
              />
              {hoursLeft > 0
                ? interpolate(t.expiresIn, { hours: hoursLeft })
                : t.expirationImminent}
            </div>
          )}
          {isExpiredLocally && (
            <div className="inline-flex items-center gap-1.5 text-xs text-neutral-500 bg-neutral-100 px-2.5 py-1 rounded-lg font-medium">
              <AlertCircle className="w-3.5 h-3.5" />
              {t.offerExpired}
            </div>
          )}
          {effectiveStatus === "ACCEPTED" && offer.client_name && (
            <div className="inline-flex items-center gap-1.5 text-xs text-green-600 font-semibold bg-green-50 px-2.5 py-1 rounded-lg">
              <CheckCircle className="w-3.5 h-3.5" />
              {t.clientLabel} {offer.client_name}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-1.5">
          <Link
            href={urlJob(offer.job_id, offer.job_is_return_trip)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-white hover:bg-brand-600 px-3 py-1.5 rounded-lg transition-all duration-200 border border-brand-600/20 hover:border-brand-600"
          >
            <Eye className="w-3.5 h-3.5" />
            {t.view}
          </Link>

          {/* Withdraw button — only for truly PENDING (not locally expired) */}
          {offer.status === "PENDING" && !isExpiredLocally && onWithdraw && (
            <button
              onClick={onWithdraw}
              disabled={isWithdrawing}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all duration-200 border ${
                isWithdrawing
                  ? "text-neutral-400 border-neutral-200 cursor-not-allowed"
                  : "text-error-500 border-error-200 hover:text-white hover:bg-error-500 hover:border-red-500"
              }`}
            >
              {isWithdrawing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Undo2 className="w-3.5 h-3.5" />
              )}
              {isWithdrawing ? "…" : t.withdraw}
            </button>
          )}

          {/* FIX #4: Contacter link — always goes to messages inbox, not job-specific */}
          {effectiveStatus === "ACCEPTED" && (
            <Link
              href="/messages"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 hover:text-on-bright hover:bg-green-500 px-3 py-1.5 rounded-lg transition-all duration-200 border border-green-200 hover:border-green-500"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {t.contact}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

// Memoized: list re-rendered by 30s polling — skip unchanged cards
export const OfferStatusCard = React.memo(OfferStatusCardInner);
