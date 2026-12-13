"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { JobFormData } from "@/lib/types/jobs";
import { STEPS } from "./newJobFormConfig";

interface NewJobActionsProps {
  handleBack: () => void;
  currentStep: number;
  loading: boolean;
  t: AppTranslationKeys;
  handleNext: () => void;
  formData: JobFormData;
}

/** Boutons précédent, suivant et envoyer. */
export default function NewJobActions({
  handleBack,
  currentStep,
  loading,
  t,
  handleNext,
  formData,
}: NewJobActionsProps) {
  return (
    <>
      <div className="mt-8 flex justify-between pt-6 border-t">
        <button
          onClick={handleBack}
          disabled={currentStep === 0 || loading}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium transition-colors
                ${
                  currentStep === 0
                    ? "text-neutral-300 cursor-not-allowed"
                    : "text-neutral-700 hover:bg-neutral-100"
                }`}
        >
          <ChevronLeft className="w-5 h-5 rtl:-scale-x-100" />
          {t.newJob.backBtn}
        </button>

        <button
          data-testid="demandes-nouvelle-suivant"
          onClick={handleNext}
          disabled={loading || (currentStep === 0 && !formData.job_type)}
          className="flex items-center gap-2 px-8 py-2.5 bg-brand-600 text-white rounded-lg font-medium hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            t.newJob.publishing
          ) : currentStep === STEPS.length - 1 ? (
            t.newJob.publishRequest
          ) : (
            <>
              {t.newJob.nextBtn}
              <ChevronRight className="w-5 h-5 rtl:-scale-x-100" />
            </>
          )}
        </button>
      </div>
    </>
  );
}
