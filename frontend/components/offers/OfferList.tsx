"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { OfferCard } from "./OfferCard";
import { ApiError } from "@/lib/api/client";
import { acceptOffer, getOffersForJob } from "@/lib/services/offers";
import { useToast } from "@/components/ui/Toast";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { formatTND } from "@/lib/format";
import { interpolate } from "@/lib/i18n/interpolate";
import type { JobOffer } from "@/lib/types/jobs";
import {
  CreditCard,
  Banknote,
  X,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { usePlatformConfig } from "@/hooks/usePlatformConfig";
import { Modal } from "@/components/ui/Modal";

interface OfferListProps {
  jobId: number;
  isJobOwner: boolean;
  onOfferAccepted?: () => void;
}

export function OfferList({
  jobId,
  isJobOwner,
  onOfferAccepted,
}: OfferListProps) {
  const router = useRouter();
  const [offers, setOffers] = useState<JobOffer[]>([]);
  // Plafond espèces lu sur le serveur (il était écrit 300 en dur ici).
  const { cod_max_amount: COD_MAX_TND, online_payment_enabled } =
    usePlatformConfig();
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<JobOffer | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const { showToast } = useToast();
  const { t } = useAppI18n();

  useEffect(() => {
    fetchOffers();
  }, [jobId]);

  const fetchOffers = async () => {
    setLoading(true);
    setFetchError(false);
    try {
      setOffers(await getOffersForJob<JobOffer>(jobId));
    } catch (error) {
      console.error("Error fetching offers:", error);
      setFetchError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptOffer = (offerId: number) => {
    const offer = offers.find((o) => o.id === offerId);
    setSelectedOffer(offer ?? null);
    setShowPaymentModal(true);
  };

  const confirmAccept = async (paymentMethod: "DIGITAL" | "COD") => {
    if (!selectedOffer) return;
    setAccepting(true);

    try {
      await acceptOffer(selectedOffer.id, paymentMethod);
      setShowPaymentModal(false);
      showToast(
        "success",
        paymentMethod === "COD"
          ? t.offersComponents.acceptedCOD
          : t.offersComponents.acceptedDigital,
      );
      fetchOffers();
      onOfferAccepted?.();
      // Redirect to booking page
      router.push(`/reservation/${jobId}`);
    } catch (error) {
      if (error instanceof ApiError && error.body) {
        const msg = error.body.error || Object.values(error.body).flat()[0];
        showToast("error", String(msg) || t.offersComponents.acceptError);
      } else {
        console.error("Error accepting offer:", error);
        showToast("error", t.errors.errorOccurred);
      }
    } finally {
      setAccepting(false);
    }
  };

  if (loading)
    return (
      <div className="text-center py-4 text-neutral-500">
        {t.offersComponents.loadingOffers}
      </div>
    );

  if (fetchError) {
    return (
      <div
        role="alert"
        className="text-center py-8 bg-error-50 rounded-xl border border-error-200"
      >
        <div className="flex items-center justify-center gap-2 text-error-700 font-medium">
          <AlertCircle className="w-5 h-5" />
          <p>{t.offersComponents.loadErrorTitle}</p>
        </div>
        <p className="text-sm text-neutral-500 mt-1">{t.browse.errorDesc}</p>
        <button
          onClick={fetchOffers}
          className="mt-3 btn-base min-h-[44px] rounded-cta bg-blue-700 px-4 text-[14.5px] text-white shadow-blue transition-colors duration-120 hover:bg-blue-800 active:translate-y-px"
        >
          {t.common.retry}
        </button>
      </div>
    );
  }

  if (offers.length === 0) {
    return (
      <div className="text-center py-8 bg-neutral-50 rounded-xl border border-dashed border-neutral-300">
        <p className="text-neutral-500">{t.offersComponents.noOffers}</p>
        {isJobOwner && (
          <p className="text-sm text-neutral-400 mt-1">
            {t.offersComponents.ownerNotified}
          </p>
        )}
      </div>
    );
  }

  const offerPrice = Number(selectedOffer?.total_price || 0);
  const codEligible = offerPrice <= COD_MAX_TND;

  return (
    <>
      <div className="flex flex-col gap-4">
        <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-2">
          {interpolate(
            offers.length > 1
              ? t.offersComponents.offersReceivedPlural
              : t.offersComponents.offersReceived,
            { n: offers.length },
          )}
        </h3>
        {offers.map((offer) => (
          <OfferCard
            key={offer.id}
            offer={offer}
            isOwner={isJobOwner}
            onAccept={handleAcceptOffer}
          />
        ))}
      </div>

      {/* Payment Method Selection Modal */}
      {showPaymentModal && selectedOffer && (
        <Modal
          open
          title={t.offersComponents.choosePayment}
          onClose={() => setShowPaymentModal(false)}
          closeDisabled={accepting}
          closeOnBackdrop
          size="md"
          bare
        >
          <div className="p-6 relative">
            <button
              type="button"
              onClick={() => setShowPaymentModal(false)}
              disabled={accepting}
              aria-label={t.common.close}
              className="absolute top-4 end-4 text-neutral-400 hover:text-neutral-600"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-[19px] font-extrabold tracking-heading text-ink-900 mb-2">
              {t.offersComponents.choosePayment}
            </h3>
            <p className="text-sm text-neutral-500 mb-6">
              {t.offersComponents.amount}{" "}
              <span className="font-bold text-neutral-900">
                {formatTND(offerPrice)}
              </span>
            </p>

            <div className="flex flex-col gap-3">
              {/* Digital Payment Option — absente en mode « espèces seules » */}
              {online_payment_enabled ? (
                <button
                  onClick={() => confirmAccept("DIGITAL")}
                  disabled={accepting}
                  className="w-full flex items-start gap-4 p-4 border-2 border-brand-600/20 rounded-xl hover:border-brand-600 hover:bg-brand-600/5 transition-all text-start disabled:opacity-50"
                >
                  <div className="w-12 h-12 rounded-xl bg-brand-600/10 flex items-center justify-center flex-shrink-0">
                    <CreditCard className="w-6 h-6 text-brand-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-neutral-900">
                      {t.offersComponents.paymentDigital}
                    </p>
                    <p className="text-sm text-neutral-500 mt-0.5">
                      {t.offersComponents.paymentDigitalDesc}
                    </p>
                    <div className="flex items-center gap-1 text-xs text-green-600 mt-1">
                      <ShieldCheck className="w-3 h-3" />
                      <span>{t.offersComponents.protectedBy}</span>
                    </div>
                  </div>
                </button>
              ) : null}

              {/* COD Option */}
              <button
                onClick={() => codEligible && confirmAccept("COD")}
                disabled={accepting || !codEligible}
                className={`w-full flex items-start gap-4 p-4 border-2 rounded-xl text-start transition-all ${
                  codEligible
                    ? "border-green-200 hover:border-green-500 hover:bg-green-50"
                    : "border-neutral-200 bg-neutral-50 opacity-60 cursor-not-allowed"
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    codEligible ? "bg-green-100" : "bg-neutral-100"
                  }`}
                >
                  <Banknote
                    className={`w-6 h-6 ${codEligible ? "text-green-600" : "text-neutral-400"}`}
                  />
                </div>
                <div>
                  <p
                    className={`font-semibold ${codEligible ? "text-neutral-900" : "text-neutral-500"}`}
                  >
                    {t.offersComponents.paymentCOD}
                  </p>
                  <p className="text-sm text-neutral-500 mt-0.5">
                    {interpolate(t.offersComponents.paymentCODDesc, {
                      cap: COD_MAX_TND,
                    })}
                  </p>
                  {!codEligible && (
                    <div className="flex items-center gap-1 text-xs text-error-500 mt-1">
                      <AlertCircle className="w-3 h-3" />
                      <span>
                        {online_payment_enabled
                          ? interpolate(t.offersComponents.codMax, {
                              n: COD_MAX_TND,
                            })
                          : interpolate(t.booking.codUnavailableCashOnly, {
                              threshold: COD_MAX_TND,
                            })}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            </div>

            {accepting && (
              <div className="mt-4 text-center text-sm text-neutral-500">
                {t.offersComponents.processing}
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
