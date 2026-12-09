"use client";

import React, { useState, useEffect, useCallback } from "react";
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
  MapPin,
  Truck,
  CreditCard,
  Banknote,
  ShieldCheck,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader2,
  ArrowLeft,
  User,
  Star,
  Wallet,
  FileText,
  Phone,
} from "lucide-react";
import { urlJob } from "@/lib/routes/jobs";
import { ActionBar } from "@/components/ui/ActionBar";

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

  const escrowStatusConfig: Record<
    string,
    { label: string; color: string; bg: string }
  > = {
    INITIATED: {
      label: t.booking.escrowInitiated,
      color: "text-warning-700",
      bg: "bg-warning-50 border-warning-200",
    },
    HELD: {
      label: t.booking.escrowHeld,
      color: "text-green-700",
      bg: "bg-green-50 border-green-200",
    },
    RELEASED: {
      label: t.booking.escrowReleasedStatus,
      color: "text-blue-700",
      bg: "bg-blue-50 border-blue-200",
    },
    REFUNDED: {
      label: t.booking.escrowRefunded,
      color: "text-blue-700",
      bg: "bg-blue-50 border-blue-200",
    },
    FAILED: {
      label: t.booking.escrowFailed,
      color: "text-error-700",
      bg: "bg-error-50 border-error-200",
    },
  };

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
  const commissionRate = booking
    ? parseFloat(booking.commission_rate) * 100
    : 15;
  const commissionAmount = (price * commissionRate) / 100;
  const netTransporteur = price - commissionAmount;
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
          <div className="bg-surface rounded-card shadow-card shadow-sm p-6">
            <h2 className="text-[14px] font-bold text-ink-700 mb-4 flex items-center gap-2">
              <Truck className="w-4 h-4 text-brand-600" />
              {t.booking.routeDetails}
            </h2>
            <div className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-orange-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-4 h-4 text-orange-500" />
                </div>
                <div>
                  <p className="text-xs text-neutral-400 font-medium">
                    {t.booking.departure}
                  </p>
                  <p className="text-sm text-neutral-900">
                    {job.pickup_address || job.pickup_governorate}
                  </p>
                </div>
              </div>
              <div className="ms-4 border-s-2 border-dashed border-neutral-200 h-4" />
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-4 h-4 text-green-500" />
                </div>
                <div>
                  <p className="text-xs text-neutral-400 font-medium">
                    {t.booking.destination}
                  </p>
                  <p className="text-sm text-neutral-900">
                    {job.dropoff_address || job.dropoff_governorate}
                  </p>
                </div>
              </div>
            </div>

            {job.scheduled_time && (
              <div className="mt-4 pt-4 border-t border-line flex items-center gap-2 text-sm text-neutral-600">
                <Clock className="w-4 h-4 text-neutral-400" />
                {formatDate(job.scheduled_time)}
              </div>
            )}
          </div>

          {/* ======================================== */}
          {/* CARD 2: Transporter Info                 */}
          {/* ======================================== */}
          {job.accepted_transporter && (
            <div className="bg-surface rounded-card shadow-card shadow-sm p-6">
              <h2 className="text-[14px] font-bold text-ink-700 mb-4 flex items-center gap-2">
                <User className="w-4 h-4 text-brand-600" />
                {t.booking.transportAssigned}
              </h2>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-brand-600/10 flex items-center justify-center text-brand-600 font-bold text-lg">
                    {(job.accepted_transporter.name || "T")[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-neutral-900 flex items-center gap-1.5">
                      {job.accepted_transporter.name}
                      <ShieldCheck className="w-4 h-4 text-green-500" />
                    </p>
                    {job.accepted_transporter.phone && (
                      <p className="text-xs text-neutral-500">
                        <Phone className="me-1 inline h-3 w-3" aria-hidden />
                        {job.accepted_transporter.phone}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ======================================== */}
          {/* CARD 3: Financial Breakdown              */}
          {/* ======================================== */}
          <div className="bg-surface rounded-card shadow-card shadow-sm p-6">
            <h2 className="text-[14px] font-bold text-ink-700 mb-4 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-brand-600" />
              {t.booking.financialDetails}
            </h2>

            <div className="flex flex-col gap-3">
              <div className="flex justify-between text-sm">
                <span className="text-neutral-600">
                  {t.booking.transportPrice}
                </span>
                <span className="font-medium text-neutral-900">
                  {formatTND(price)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-600">
                  {interpolate(t.booking.platformFeePct, {
                    rate: commissionRate.toFixed(0),
                  })}
                </span>
                <span className="text-neutral-500">
                  - {formatTND(commissionAmount)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-600 font-medium">
                  {t.booking.transporterNet}
                </span>
                <span className="font-semibold text-brand-600">
                  {formatTND(netTransporteur)}
                </span>
              </div>
              <div className="border-t border-line pt-3 flex justify-between">
                <span className="font-semibold text-neutral-900">
                  {t.booking.totalPayClient}
                </span>
                <span className="text-xl font-bold text-brand-600">
                  {formatTND(price)}
                </span>
              </div>
            </div>

            {/* Payment Method Badge */}
            <div className="mt-4 pt-4 border-t border-line">
              {isDigital ? (
                <div className="flex items-center gap-3 p-3 bg-brand-600/5 rounded-xl border border-brand-600/10">
                  <CreditCard className="w-5 h-5 text-brand-600" />
                  <div>
                    <p className="text-[14px] font-bold text-ink-900">
                      {t.booking.paymentDigital}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {t.booking.paymentDigitalDesc}
                    </p>
                  </div>
                </div>
              ) : isCOD ? (
                <div className="flex items-center gap-3 p-3 bg-green-50 rounded-xl border border-green-200">
                  <Banknote className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="text-[14px] font-bold text-ink-900">
                      {t.booking.paymentCODParen}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {t.booking.paymentCODAtDelivery}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 p-3 bg-neutral-50 rounded-xl border border-neutral-200">
                  <Clock className="w-5 h-5 text-neutral-400" />
                  <div>
                    <p className="text-[14px] font-bold text-ink-900">
                      {t.booking.paymentPending}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {t.booking.paymentPendingDesc}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ======================================== */}
          {/* CARD 4: Escrow Status (Digital Only)     */}
          {/* ======================================== */}
          {isDigital && (
            <div className="bg-surface rounded-card shadow-card shadow-sm p-6">
              <h2 className="text-[14px] font-bold text-ink-700 mb-4 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-green-600" />
                {t.booking.escrowStatusTitle}
              </h2>

              {escrow ? (
                <div
                  className={`p-4 rounded-xl border ${escrowStatusConfig[escrow.status]?.bg || "bg-neutral-50 border-neutral-200"}`}
                >
                  <div className="flex items-center gap-2">
                    {escrow.status === "HELD" ? (
                      <ShieldCheck className="w-5 h-5 text-green-600" />
                    ) : escrow.status === "RELEASED" ? (
                      <CheckCircle className="w-5 h-5 text-blue-600" />
                    ) : (
                      <Clock className="w-5 h-5 text-warning-600" />
                    )}
                    <span
                      className={`font-semibold ${escrowStatusConfig[escrow.status]?.color || "text-neutral-700"}`}
                    >
                      {escrowStatusConfig[escrow.status]?.label ||
                        escrow.status}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-2 mb-4">
                    {interpolate(t.booking.escrowAmount, {
                      amount: escrow.amount,
                    })}
                  </p>

                  {/* Timeline */}
                  <div className="space-y-3 relative before:absolute before:inset-0 before:ms-2 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-[1.5px] before:bg-[#DFE4EE]">
                    {/* Booking Created */}
                    {booking?.created_at && (
                      <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                        <div className="flex items-center justify-center w-4 h-4 rounded-full border-2 border-white bg-neutral-300 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2" />
                        <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-2 rounded border border-line bg-white shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <div className="font-medium text-xs text-neutral-900">
                              {t.booking.timelineBookingCreated}
                            </div>
                            <time className="text-[10px] font-medium text-neutral-500">
                              {formatDate(booking.created_at)}
                            </time>
                          </div>
                        </div>
                      </div>
                    )}
                    {/* Escrow Initiated/Held */}
                    {escrow?.created_at && (
                      <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                        <div
                          className={`flex items-center justify-center w-4 h-4 rounded-full border-2 border-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 ${escrow.status === "HELD" || escrow.status === "RELEASED" ? "bg-green-500" : "bg-neutral-300"}`}
                        />
                        <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-2 rounded border border-line bg-white shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <div className="font-medium text-xs text-neutral-900">
                              {t.booking.timelineFundsSecured}
                            </div>
                            <time className="text-[10px] font-medium text-neutral-500">
                              {formatDate(escrow.created_at)}
                            </time>
                          </div>
                        </div>
                      </div>
                    )}
                    {/* Escrow Released */}
                    <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div
                        className={`flex items-center justify-center w-4 h-4 rounded-full border-2 border-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 ${escrow.status === "RELEASED" ? "bg-blue-500" : "bg-neutral-300"}`}
                      />
                      <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-2 rounded border border-line bg-white shadow-sm">
                        <div className="flex items-center justify-between mb-1">
                          <div className="font-medium text-xs text-neutral-900">
                            {t.booking.timelineFundsReleased}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-tile bg-warning-50 p-4">
                  <div className="flex items-center gap-2 text-warning-700">
                    <AlertCircle className="h-5 w-5" strokeWidth={2} />
                    <span className="text-[14.5px] font-bold">
                      {t.booking.paymentNotYetDone}
                    </span>
                  </div>
                  <p className="mt-1 text-[12.5px] text-warning-700/80">
                    {t.booking.clickPayToSecure}
                  </p>
                </div>
              )}

              {/* Escrow Active Confirmation */}
              {escrowActive && (
                <div className="mt-4 rounded-tile bg-green-50 p-3.5 text-center">
                  <p className="inline-flex items-center gap-2 text-[14px] font-bold text-green-800">
                    <ShieldCheck className="h-4 w-4" strokeWidth={2.2} />
                    {t.booking.escrowSecuredTitle}
                  </p>
                  <p className="text-xs text-green-600 mt-1">
                    {t.booking.escrowSecuredDesc}
                  </p>
                </div>
              )}

              {escrowReleased && (
                <div className="mt-4 rounded-tile bg-blue-50 p-3.5 text-center">
                  <p className="inline-flex items-center gap-2 text-[14px] font-bold text-blue-800">
                    <Banknote className="h-4 w-4" strokeWidth={2.2} />
                    {t.booking.escrowReleasedTitle}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    {t.booking.escrowReleasedDesc}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ======================================== */}
          {/* Trust & Security Footer                  */}
          {/* ======================================== */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="w-5 h-5 text-brand-600" />
              <h3 className="font-semibold text-neutral-900 text-sm">
                {t.booking.protectedTitle}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-neutral-600">
                  {t.booking.protectedVerified}
                </p>
              </div>
              <div className="flex items-start gap-2">
                <Wallet className="w-4 h-4 text-brand-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-neutral-600">
                  {/* Le séquestre n'existe que pour une réservation payée en
                      ligne ; en espèces, le code de livraison protège. */}
                  {isDigital
                    ? t.booking.protectedEscrow
                    : t.booking.protectedCash}
                </p>
              </div>
              <div className="flex items-start gap-2">
                <Star className="w-4 h-4 text-warning-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-neutral-600">
                  {t.booking.protectedSupport}
                </p>
              </div>
            </div>
          </div>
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
