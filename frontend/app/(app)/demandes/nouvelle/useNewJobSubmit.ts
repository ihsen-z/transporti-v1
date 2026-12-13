import type { useToast } from "@/components/ui/Toast";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  ApiError,
  getApiErrorReason,
  isClassicChannelDisabled,
} from "@/lib/api/client";
import { publishJob } from "@/lib/services/returnTrips";
import { interpolate } from "@/lib/i18n/interpolate";
import type { JobFormData } from "@/lib/types/jobs";
import { urlJob } from "@/lib/routes/jobs";
import { MIN_SCHEDULE_DELAY_MS, STEPS } from "./newJobFormConfig";

interface useNewJobSubmitOptions {
  formData: JobFormData;
  t: AppTranslationKeys;
  currentStep: number;
  setValidationError: Dispatch<SetStateAction<string | null>>;
  setCurrentStep: Dispatch<SetStateAction<number>>;
  loading: boolean;
  setLoading: Dispatch<SetStateAction<boolean>>;
  isReturnTrip: boolean;
  DRAFT_KEY: "transporti-job-draft-return" | "transporti-job-draft";
  router: AppRouterInstance;
  showToast: ReturnType<typeof useToast>["showToast"];
}

/** Validation de chaque étape et envoi de la demande. */
export function useNewJobSubmit({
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
}: useNewJobSubmitOptions) {
  // Validation bloquante par étape — les erreurs apparaissent avant "Suivant",
  // pas au moment de la publication.
  const validateStep = (step: number): string | null => {
    switch (step) {
      case 0:
        if (!formData.job_type) return t.newJob.chooseServiceType;
        return null;
      case 1: {
        const missing: string[] = [];
        if (!formData.pickup_address.trim())
          missing.push(t.newJob.fieldPickupAddress);
        if (!formData.pickup_governorate)
          missing.push(t.newJob.fieldPickupGovLower);
        if (!formData.dropoff_address.trim())
          missing.push(t.newJob.fieldDropoffAddress);
        if (!formData.dropoff_governorate)
          missing.push(t.newJob.fieldDropoffGovLower);
        if (missing.length > 0)
          return interpolate(t.newJob.fillFields, {
            fields: missing.join(", "),
          });
        return null;
      }
      case 3: {
        if (!formData.scheduled_time) return t.newJob.selectDateTime;
        const selected = new Date(formData.scheduled_time);
        if (selected.getTime() < Date.now() + MIN_SCHEDULE_DELAY_MS)
          return t.newJob.dateMin24h;
        if (
          formData.price_tnd_min &&
          formData.price_tnd_max &&
          Number(formData.price_tnd_min) > Number(formData.price_tnd_max)
        )
          return t.newJob.budgetMinMax;
        return null;
      }
      default:
        return null;
    }
  };

  const handleNext = () => {
    const error = validateStep(currentStep);
    setValidationError(error);
    if (error) return;

    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
      window.scrollTo(0, 0);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setValidationError(null);
      setCurrentStep(currentStep - 1);
      window.scrollTo(0, 0);
    }
  };

  const handleSubmit = async () => {
    if (loading) return;
    setLoading(true);
    try {
      // Clean up data before sending
      const payload: Record<string, any> = { ...formData };

      // Round lat/lng to 6 decimal places for DecimalField compatibility
      if (payload.pickup_lat != null)
        payload.pickup_lat = Number(Number(payload.pickup_lat).toFixed(6));
      if (payload.pickup_lng != null)
        payload.pickup_lng = Number(Number(payload.pickup_lng).toFixed(6));
      if (payload.dropoff_lat != null)
        payload.dropoff_lat = Number(Number(payload.dropoff_lat).toFixed(6));
      if (payload.dropoff_lng != null)
        payload.dropoff_lng = Number(Number(payload.dropoff_lng).toFixed(6));

      // Convert empty strings to null for optional DecimalFields
      if (!payload.price_tnd_min) payload.price_tnd_min = null;
      if (!payload.price_tnd_max) payload.price_tnd_max = null;

      // Remove null lat/lng to avoid sending empty values
      if (payload.pickup_lat == null) delete payload.pickup_lat;
      if (payload.pickup_lng == null) delete payload.pickup_lng;
      if (payload.dropoff_lat == null) delete payload.dropoff_lat;
      if (payload.dropoff_lng == null) delete payload.dropoff_lng;

      // Le choix de l'endpoint selon le type d'annonce vit dans le service.
      const data = await publishJob(isReturnTrip, payload);

      if (data && data.job) {
        // Publication réussie : le brouillon n'a plus de raison d'être.
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {}
        router.push(urlJob(data.job.id, isReturnTrip));
      } else {
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {}
        router.push("/jobs");
      }
    } catch (error: unknown) {
      console.error("Publish Error:", error);

      let errorMessage: string = t.newJob.publishGenericError;

      if (isClassicChannelDisabled(error)) {
        // Canal classique fermé côté serveur (page ouverte avant la
        // fermeture) : sa phrase dit déjà quoi faire à la place.
        errorMessage = getApiErrorReason(error) ?? errorMessage;
      } else if (error instanceof ApiError && error.body) {
        // Erreurs par champ traduites en libellés lisibles, affichées dans
        // une bannière persistante (un toast de 4 s est illisible ici).
        const fieldLabels = t.newJob.fieldLabels as Record<string, string>;
        const fieldErrors = Object.entries(error.body)
          .map(([key, val]) => {
            const label = fieldLabels[key] || key;
            const text = Array.isArray(val) ? val.join(", ") : String(val);
            return `${label} : ${text}`;
          })
          .join(" — ");
        errorMessage = interpolate(t.newJob.publishImpossible, {
          errors: fieldErrors,
        });
      } else if (error instanceof Error && error.message) {
        errorMessage = error.message;
      }

      setValidationError(errorMessage);
      showToast("error", t.newJob.publishCheckForm);
    } finally {
      setLoading(false);
    }
  };

  return { handleBack, handleNext };
}
