"use client";

import { Check } from "lucide-react";
import { STEPS } from "./newJobFormConfig";

interface NewJobProgressBarProps {
  currentStep: number;
  stepTitles: (
    | "Type de service"
    | "Adresses"
    | "Détails"
    | "Date & Budget"
    | "Confirmation"
    | "نوع الخدمة"
    | "العناوين"
    | "التفاصيل"
    | "التاريخ والميزانية"
    | "التأكيد"
  )[];
}

/** Barre de progression des étapes. */
export default function NewJobProgressBar({
  currentStep,
  stepTitles,
}: NewJobProgressBarProps) {
  return (
    <>
      <div className="mb-8">
        <div className="flex justify-between items-center mb-4">
          {STEPS.map((step, index) => (
            <div
              key={step.id}
              className="flex flex-col items-center flex-1 relative"
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold z-10 transition-colors
                    ${
                      index <= currentStep
                        ? "bg-brand-600 text-white"
                        : "bg-neutral-200 text-neutral-500"
                    }`}
              >
                {index < currentStep ? (
                  <Check className="w-5 h-5" />
                ) : (
                  index + 1
                )}
              </div>
              <span className="text-xs mt-2 text-neutral-600 hidden sm:block">
                {stepTitles[index]}
              </span>

              {/* Connecting Line */}
              {index < STEPS.length - 1 && (
                <div
                  className={`absolute top-4 left-1/2 w-full h-[2px] -z-0 transition-colors
                    ${index < currentStep ? "bg-brand-600" : "bg-neutral-200"}`}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
