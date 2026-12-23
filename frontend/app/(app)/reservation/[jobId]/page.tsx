"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import {
  getBooking,
  getEscrow,
  getReservedJob,
  initiatePayment,
  type Escrow as EscrowData,
  type Reservation as BookingData,
  type TransportReserve as JobData,
} from "@/lib/services/bookings";
import { useToast } from "@/components/ui/Toast";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { formatTND, formatDate as formatDateI18n } from "@/lib/format";
import { interpolate } from "@/lib/i18n/interpolate";
import Link from "next/link";
import {
  CreditCard,
  AlertCircle,
  Loader2,
  ArrowLeft,
  FileText,
} from "lucide-react";
import { urlJob } from "@/lib/routes/jobs";
import { ActionBar } from "@/components/ui/ActionBar";
import { buildEscrowStatusConfig } from "./buildEscrowStatusConfig";
import BookingRouteCard from "./BookingRouteCard";
import BookingTransporterCard from "./BookingTransporterCard";
import BookingFinancialCard, {
  type CommissionDetail,
} from "./BookingFinancialCard";
import BookingEscrowCard from "./BookingEscrowCard";
import BookingTrustFooter from "./BookingTrustFooter";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/*  Booking Page                                                              */
/* -------------------------------------------------------------------------- */

export default function BookingPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useAppI18n();

  const jobId = params?.jobId
    ? parseInt(Array.isArray(params.jobId) ? params.jobId[0] : params.jobId)
    : null;

  const [job, setJob] = useState<JobData | null>(null);
  const [booking, setBooking] = useState<BookingData | null>(null);
  const [escrow, setEscrow] = useState<EscrowData | null>(null);
  const [loading, setLoading] = useState(true);
  const [initiatingPayment, setInitiatingPayment] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch job details
      setJob(await getReservedJob(Number(jobId)));

      // La reservation et l'escrow peuvent legitimement ne pas exister encore :
      // le service rend `null` plutot que de lever.
      setBooking(await getBooking(Number(jobId)));

      setEscrow(await getEscrow(Number(jobId)));
    } catch (err) {
      console.error("Error fetching booking data:", err);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    if (jobId) fetchAll();
  }, [jobId, fetchAll]);

  /* ---- Initiate Digital Payment ---- */
  const handleInitiatePayment = async () => {
    if (!jobId) return;
    setInitiatingPayment(true);
    try {
      const result = await initiatePayment(Number(jobId));

      if (result.payment_url) {
        showToast("success", t.booking.redirectingToast);
        // Redirect to payment gateway
        window.location.href = result.payment_url;
      } else {
        showToast("error", t.booking.paymentUrlUnavailable);
      }
    } catch (error) {
      if (error instanceof ApiError && error.body) {
        const msg = (error.body as any)?.error || t.booking.paymentError;
        showToast("error", msg);
      } else {
        showToast("error", t.booking.networkErrorRetry);
      }
    } finally {
      setInitiatingPayment(false);
    }
  };

  /* ---- Helpers ---- */
  const formatDate = (dateStr: string) =>
    formatDateI18n(dateStr, undefined, {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const jobTypeLabel: Record<string, string> = {
    TRANSPORT: t.booking.jobTypeTransport,
    MOVING: t.booking.jobTypeMoving,
    DELIVERY: t.booking.jobTypeDelivery,
  };

  const escrowStatusConfig = buildEscrowStatusConfig({ t });

  /* ---- Loading / Error ---- */
  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-brand-600 mx-auto mb-3" />
          <p className="text-neutral-500 text-sm">
            {t.booking.reservationLoading}
          </p>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-8 text-center">
        <AlertCircle className="w-12 h-12 text-error-400 mx-auto mb-3" />
        <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-1">
          {t.booking.reservationNotFound}
        </h2>
        <p className="text-neutral-500 text-sm mb-4">
          {t.booking.notFoundNoAccess}
        </p>
        <Link
          href="/jobs"
          className="text-brand-600 font-medium hover:text-brand-700"
        >
          {t.booking.backToJobs}
        </Link>
      </div>
    );
  }

  const isOwner = user?.id === job.owner?.id;
  const price = booking
    ? parseFloat(booking.final_price)
    : job.accepted_transporter?.total_price || 0;
  // Commission et net viennent du serveur. Sans réservation, aucun des deux
  // n'est connu : on ne les affiche pas plutôt que de les estimer.
  const commission: CommissionDetail | null = booking
    ? {
        rate: parseFloat(booking.commission_rate) * 100,
        amount: parseFloat(booking.commission_amount),
        net: parseFloat(booking.price_net),
      }
    : null;
  const isDigital = booking?.payment_method === "DIGITAL";
  const isCOD = booking?.payment_method === "COD";
  const needsPayment =
    isDigital &&
    (!escrow || escrow.status === "INITIATED" || escrow.status === "FAILED");
  const escrowActive = escrow?.status === "HELD";
  const escrowReleased = escrow?.status === "RELEASED";

  return (
    <div className="px-5 pb-10 pt-6 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        {/* Back link */}
        <Link
          // `jobId ?? ""` suit la convention du libelle juste en dessous :
          // un segment d'URL non numerique laisse `jobId` a null.
          href={urlJob(job?.id ?? jobId ?? "", job?.is_return_trip)}
          className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-brand-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:-scale-x-100" />
          {interpolate(t.booking.backToMission, { id: jobId ?? "" })}
        </Link>

        {/* Header */}
        <div className="mb-8">
          <h2 className="text-[21px] font-extrabold tracking-heading text-ink-900 flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-600/10 rounded-xl flex items-center justify-center">
              <FileText className="w-5 h-5 text-brand-600" />
            </div>
            {t.booking.pageTitle}
          </h2>
          <p className="text-neutral-500 mt-1 text-sm">
            {interpolate(t.booking.missionSubtitle, {
              id: jobId ?? "",
              type: jobTypeLabel[job.job_type] || job.job_type,
            })}
          </p>
        </div>

        <div className="flex flex-col gap-6">
          {/* ======================================== */}
          {/* CARD 1: Route Summary                    */}
          {/* ======================================== */}
          <BookingRouteCard t={t} job={job} formatDate={formatDate} />

          {/* ======================================== */}
          {/* CARD 2: Transporter Info                 */}
          {/* ======================================== */}
          <BookingTransporterCard job={job} t={t} />

          {/* ======================================== */}
          {/* CARD 3: Financial Breakdown              */}
          {/* ======================================== */}
          <BookingFinancialCard
            t={t}
            price={price}
            commission={commission}
            isDigital={isDigital}
            isCOD={isCOD}
          />

          {/* ======================================== */}
          {/* CARD 4: Escrow Status (Digital Only)     */}
          {/* ======================================== */}
          <BookingEscrowCard
            isDigital={isDigital}
            t={t}
            escrow={escrow}
            escrowStatusConfig={escrowStatusConfig}
            booking={booking}
            formatDate={formatDate}
            escrowActive={escrowActive}
            escrowReleased={escrowReleased}
          />

          {/* ======================================== */}
          {/* Trust & Security Footer                  */}
          {/* ======================================== */}
          <BookingTrustFooter t={t} isDigital={isDigital} />
        </div>
      </div>

      {/* Barre d'action fixe (charte §3) : total à gauche, CTA orange à
          droite. C'est le seul orange de l'écran ; tant qu'elle est montée,
          la coquille applicative masque la navigation basse. */}
      {isOwner && needsPayment && (
        <ActionBar
          totalLabel={t.booking.totalPay}
          totalValue={formatTND(price)}
        >
          <button
            onClick={handleInitiatePayment}
            disabled={initiatingPayment}
            className="cta btn-base w-full max-w-[260px] disabled:cursor-not-allowed"
          >
            {initiatingPayment ? (
              <>
                <Loader2 className="h-[18px] w-[18px] animate-spin" />
                {t.booking.redirecting}
              </>
            ) : (
              <>
                <CreditCard className="h-[18px] w-[18px]" strokeWidth={2.2} />
                {interpolate(t.booking.payNowAmount, {
                  amount: price.toFixed(2),
                })}
              </>
            )}
          </button>
        </ActionBar>
      )}
    </div>
  );
}
