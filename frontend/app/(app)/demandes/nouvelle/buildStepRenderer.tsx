"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { AlertCircle, Lightbulb, MapPin } from "lucide-react";
import { interpolate } from "@/lib/i18n/interpolate";
import type { JobFormData } from "@/lib/types/jobs";
import { JobTypeSelector } from "@/components/jobs/JobTypeSelector";
import { LocationPicker } from "@/components/jobs/LocationPicker";
import { TransportDetailsForm } from "@/components/jobs/TransportDetailsForm";
import { MovingDetailsForm } from "@/components/jobs/MovingDetailsForm";
import { JobPreview } from "@/components/jobs/JobPreview";
import {
  MIN_SCHEDULE_DELAY_MS,
  toLocalDatetimeValue,
} from "./newJobFormConfig";

interface buildStepRendererOptions {
  currentStep: number;
  formData: JobFormData;
  updateFormData: (newData: Partial<JobFormData>) => void;
  t: AppTranslationKeys;
  setValidationError: Dispatch<SetStateAction<string | null>>;
  validationError: string | null;
  priceEstimate: {
    min: number;
    max: number;
    distance_km: number;
    grid_source: string;
  } | null;
  estimateLoading: boolean;
  isReturnTrip: boolean;
}

/** Contenu de l'étape en cours du formulaire. */
export function buildStepRenderer({
  currentStep,
  formData,
  updateFormData,
  t,
  setValidationError,
  validationError,
  priceEstimate,
  estimateLoading,
  isReturnTrip,
}: buildStepRendererOptions) {
  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return (
          <JobTypeSelector
            selectedType={formData.job_type}
            onSelect={(type) => updateFormData({ job_type: type })}
          />
        );
      case 1:
        return <LocationPicker data={formData} onChange={updateFormData} />;
      case 2:
        return formData.job_type === "TRANSPORT" ? (
          <TransportDetailsForm data={formData} onChange={updateFormData} />
        ) : (
          <MovingDetailsForm data={formData} onChange={updateFormData} />
        );
      case 3:
        return (
          <div className="flex flex-col gap-6">
            <div>
              <label htmlFor="nouvelle-demande-date" className="label mb-[7px]">
                {t.newJob.dateTimeLabel}
              </label>
              <input
                id="nouvelle-demande-date"
                type="datetime-local"
                value={formData.scheduled_time}
                min={toLocalDatetimeValue(
                  new Date(Date.now() + MIN_SCHEDULE_DELAY_MS),
                )}
                onChange={(e) => {
                  updateFormData({ scheduled_time: e.target.value });
                  setValidationError(null);
                }}
                className={`w-full p-3 border rounded-xl focus:ring-2 focus:ring-blue-700 transition-colors ${
                  validationError
                    ? "border-red-400 bg-error-50"
                    : "border-neutral-300"
                }`}
              />
              {validationError ? (
                <p className="text-sm text-error-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {validationError}
                </p>
              ) : (
                <p className="text-sm text-neutral-500 mt-1">
                  {t.newJob.dateTimeHint}
                </p>
              )}
            </div>

            {/* L5: Price estimation badge */}
            {priceEstimate && (
              <div className="p-3 bg-accent-50 border border-accent-200 rounded-xl flex items-center gap-3 text-sm">
                <Lightbulb className="w-5 h-5 text-accent-600 flex-shrink-0" />
                <div>
                  <span className="font-semibold text-accent-800">
                    {interpolate(t.newJob.priceEstimate, {
                      min: priceEstimate.min,
                      max: priceEstimate.max,
                    })}
                  </span>
                  <span className="text-accent-600 ms-2 inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {interpolate(t.newJob.distanceKm, {
                      km: priceEstimate.distance_km,
                    })}
                  </span>
                </div>
              </div>
            )}
            {estimateLoading && (
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-500 animate-pulse">
                {t.newJob.estimateLoading}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="nouvelle-demande-budget-min"
                  className="label mb-[7px]"
                >
                  {t.newJob.budgetMinShort}
                </label>
                <input
                  id="nouvelle-demande-budget-min"
                  type="number"
                  value={formData.price_tnd_min}
                  onChange={(e) =>
                    updateFormData({ price_tnd_min: e.target.value })
                  }
                  placeholder={
                    priceEstimate
                      ? String(priceEstimate.min)
                      : t.newJob.budgetOptional
                  }
                  className="field"
                />
              </div>
              <div>
                <label
                  htmlFor="nouvelle-demande-budget-max"
                  className="label mb-[7px]"
                >
                  {t.newJob.budgetMaxShort}
                </label>
                <input
                  id="nouvelle-demande-budget-max"
                  type="number"
                  value={formData.price_tnd_max}
                  onChange={(e) =>
                    updateFormData({ price_tnd_max: e.target.value })
                  }
                  placeholder={
                    priceEstimate
                      ? String(priceEstimate.max)
                      : t.newJob.budgetOptional
                  }
                  className="field"
                />
              </div>
            </div>

            {/* Available capacity for return trips */}
            {isReturnTrip && (
              <div>
                <label
                  htmlFor="nouvelle-demande-capacite"
                  className="label mb-[7px]"
                >
                  {t.newJob.capacityLabel}
                </label>
                <input
                  id="nouvelle-demande-capacite"
                  type="text"
                  value={formData.available_capacity}
                  onChange={(e) =>
                    updateFormData({ available_capacity: e.target.value })
                  }
                  placeholder={t.newJob.capacityPlaceholder}
                  className="field"
                />
                <p className="text-sm text-neutral-500 mt-1">
                  {t.newJob.capacityHint}
                </p>
              </div>
            )}
          </div>
        );
      case 4:
        return <JobPreview data={formData} />;
      default:
        return null;
    }
  };

  return renderStep;
}
