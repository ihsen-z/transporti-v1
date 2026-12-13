"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

import { AlertCircle } from "lucide-react";

import {
  countMatchingReturnTrips,
  estimatePrice,
} from "@/lib/services/returnTrips";
import { useToast } from "@/components/ui/Toast";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

import type { JobFormData } from "@/lib/types/jobs";

import { STEPS, makeInitialFormData } from "./newJobFormConfig";
import { useNewJobSubmit } from "./useNewJobSubmit";
import { buildStepRenderer } from "./buildStepRenderer";
import NewJobProgressBar from "./NewJobProgressBar";
import MatchingTripsBanner from "./MatchingTripsBanner";
import NewJobActions from "./NewJobActions";

export default function NewJobPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isReturnTrip = searchParams.get("return_trip") === "true";
  const { user } = useAuth();
  const { t } = useAppI18n();
  const stepTitles = [
    t.newJob.step1,
    t.newJob.step2,
    t.newJob.step3,
    t.newJob.step4,
    t.newJob.step5,
  ];
  const [currentStep, setCurrentStep] = useState(isReturnTrip ? 1 : 0); // skip type for return trips
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();
  const [formData, setFormData] = useState<JobFormData>(() =>
    makeInitialFormData(isReturnTrip),
  );

  const [validationError, setValidationError] = useState<string | null>(null);

  // Funnel fallback (pivot §5.2-B): governorates prefilled from the return-trip
  // search when no compatible trip was found ("publier une demande en 1 clic").
  useEffect(() => {
    const pg = searchParams.get("pickup_governorate");
    const dg = searchParams.get("dropoff_governorate");
    if (pg || dg) {
      setFormData((prev) => ({
        ...prev,
        ...(pg ? { pickup_governorate: pg } : {}),
        ...(dg ? { dropoff_governorate: dg } : {}),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Matching v1 (pivot §5.2-A): while the client fills a classic request,
  // suggest compatible return trips before they publish.
  const [matchCount, setMatchCount] = useState<number | null>(null);
  useEffect(() => {
    if (isReturnTrip) return;
    const pg = formData.pickup_governorate;
    const dg = formData.dropoff_governorate;
    if (!pg || !dg || pg === dg) {
      setMatchCount(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      countMatchingReturnTrips(pg, dg, formData.scheduled_time || undefined)
        .then((compte) => {
          if (!cancelled) setMatchCount(compte);
        })
        .catch(() => {
          if (!cancelled) setMatchCount(null);
        });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isReturnTrip,
    formData.pickup_governorate,
    formData.dropoff_governorate,
    formData.scheduled_time,
  ]);

  /* -------------- Brouillon (localStorage) -------------- */
  const DRAFT_KEY = isReturnTrip
    ? "transporti-job-draft-return"
    : "transporti-job-draft";
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);

  // Restauration au montage — un refresh ou un retour arrière ne perd plus le formulaire.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft?.formData) {
          setFormData((prev) => ({ ...prev, ...draft.formData }));
          if (
            typeof draft.currentStep === "number" &&
            draft.currentStep >= 0 &&
            draft.currentStep < STEPS.length
          ) {
            setCurrentStep(draft.currentStep);
          }
          setDraftRestored(true);
        }
      }
    } catch {
      // brouillon corrompu — on repart de zéro
    }
    setDraftLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sauvegarde à chaque modification (après la restauration initiale).
  useEffect(() => {
    if (!draftLoaded) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ formData, currentStep }),
      );
    } catch {
      // stockage plein/indisponible — non bloquant
    }
  }, [formData, currentStep, draftLoaded, DRAFT_KEY]);

  const discardDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
    setFormData(makeInitialFormData(isReturnTrip));
    setCurrentStep(isReturnTrip ? 1 : 0);
    setDraftRestored(false);
    setValidationError(null);
  };

  // L5: Price estimation state
  const [priceEstimate, setPriceEstimate] = useState<{
    min: number;
    max: number;
    distance_km: number;
    grid_source: string;
  } | null>(null);
  const [estimateLoading, setEstimateLoading] = useState(false);

  // L5: Fetch price estimate when coordinates and job_type are set
  useEffect(() => {
    const { pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, job_type } =
      formData;
    if (pickup_lat && pickup_lng && dropoff_lat && dropoff_lng && job_type) {
      const fetchEstimate = async () => {
        setEstimateLoading(true);
        try {
          const estimate = await estimatePrice(
            { pickup_lat, pickup_lng, dropoff_lat, dropoff_lng },
            job_type,
          );
          setPriceEstimate(estimate);
          // Pre-fill budget if empty
          if (!formData.price_tnd_min && !formData.price_tnd_max) {
            updateFormData({
              price_tnd_min: String(estimate.min),
              price_tnd_max: String(estimate.max),
            });
          }
        } catch (_err) {
          // Non-blocking
          setPriceEstimate(null);
        } finally {
          setEstimateLoading(false);
        }
      };
      fetchEstimate();
    }
  }, [
    formData.pickup_lat,
    formData.pickup_lng,
    formData.dropoff_lat,
    formData.dropoff_lng,
    formData.job_type,
  ]);

  // Validation bloquante par étape — les erreurs apparaissent avant "Suivant",
  // pas au moment de la publication.
  const { handleBack, handleNext } = useNewJobSubmit({
    formData,
    t,
    currentStep,
    setValidationError,
    setCurrentStep,
    loading,
    setLoading,
    isReturnTrip,
    DRAFT_KEY,
    router,
    showToast,
  });

  const updateFormData = (newData: Partial<JobFormData>) => {
    setFormData((prev) => {
      const updated = { ...prev, ...newData };
      // Ensure specifications is merged, not replaced
      if (newData.specifications && prev.specifications) {
        updated.specifications = {
          ...prev.specifications,
          ...newData.specifications,
        };
      }
      return updated;
    });
  };

  const renderStep = buildStepRenderer({
    currentStep,
    formData,
    updateFormData,
    t,
    setValidationError,
    validationError,
    priceEstimate,
    estimateLoading,
    isReturnTrip,
  });

  return (
    <div className=" py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        {/* Progress Bar */}
        <NewJobProgressBar currentStep={currentStep} stepTitles={stepTitles} />

        {/* Content Card */}
        <div className="bg-surface rounded-card shadow-card p-6 sm:p-8">
          <h2 className="text-[21px] font-extrabold tracking-heading text-ink-900 mb-6">
            {isReturnTrip && currentStep === 0
              ? t.newJob.returnTripTitle
              : stepTitles[currentStep]}
          </h2>

          {/* Return trip header info */}
          {isReturnTrip && currentStep <= 1 && (
            <div className="mb-6 bg-blue-50 rounded-tile p-4">
              <p className="text-sm text-blue-700 font-medium">
                {t.newJob.returnBannerPre}
                <strong>{t.newJob.returnBannerBold}</strong>
                {t.newJob.returnBannerPost}
              </p>
            </div>
          )}

          {/* Brouillon restauré */}
          {draftRestored && (
            <div className="mb-6 flex items-center justify-between gap-3 bg-brand-600/5 border border-brand-600/20 rounded-xl p-3 text-sm">
              <p className="text-brand-700">{t.newJob.draftRestored}</p>
              <button
                type="button"
                onClick={discardDraft}
                className="flex-shrink-0 text-brand-600 font-medium hover:underline"
              >
                {t.newJob.draftRestart}
              </button>
            </div>
          )}

          {/* Matching v1 (pivot) : des trajets retour existent sur ce corridor */}
          <MatchingTripsBanner
            isReturnTrip={isReturnTrip}
            matchCount={matchCount}
            t={t}
            formData={formData}
          />

          {renderStep()}

          {/* Erreur de validation (l'étape Date & Budget a son affichage inline) */}
          {validationError && currentStep !== 3 && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2 bg-error-50 rounded-tile p-3 text-sm text-error-700"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <p>{validationError}</p>
            </div>
          )}

          {/* Actions */}
          <NewJobActions
            handleBack={handleBack}
            currentStep={currentStep}
            loading={loading}
            t={t}
            handleNext={handleNext}
            formData={formData}
          />
        </div>
      </div>
    </div>
  );
}
