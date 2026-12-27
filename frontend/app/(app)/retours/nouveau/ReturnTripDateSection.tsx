"use client";

import type { ReturnTripForm } from "@/lib/returnTrips/formulaire";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";

import { Calendar } from "lucide-react";
import { dateDepartRapide } from "@/lib/returnTrips/formulaire";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ReturnTripDateSectionProps {
  t: AppTranslationKeys["returnTrip"];
  update: (field: string, value: string) => void;
  form: ReturnTripForm;
  minDate: string;
}

/** Jour de départ, par choix rapide. */
export default function ReturnTripDateSection({
  t,
  update,
  form,
  minDate,
}: ReturnTripDateSectionProps) {
  const { t: textes } = useAppI18n();
  return (
    <>
      <div className="p-6 border-b border-line">
        <h3 className="text-[14px] font-bold text-ink-700 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-blue-600" />
          {t.sectionWhen}
        </h3>
        {/* T1.2 — saisie 3 : choix tactile plutôt que calendrier. Un
              calendrier pour « je rentre aujourd'hui » est une friction pure. */}
        <div className="flex gap-2 mb-3">
          {(
            [
              {
                cle: "aujourdhui",
                label: textes.ecrans.retours.aujourdhui,
                jours: 0,
              },
              { cle: "demain", label: textes.ecrans.retours.demain, jours: 1 },
            ] as const
          ).map((choix) => (
            <button
              key={choix.cle}
              type="button"
              data-testid={`retours-nouveau-date-${choix.cle}`}
              onClick={() =>
                update("scheduled_time", dateDepartRapide(choix.jours))
              }
              className="flex-1 px-3 py-2.5 rounded-xl border border-neutral-200 text-sm font-medium text-neutral-700 hover:border-blue-500 hover:bg-blue-50 focus:ring-2 focus:ring-blue-600/20 outline-none transition-all"
            >
              {choix.label}
            </button>
          ))}
        </div>
        <input
          type="datetime-local"
          data-testid="retours-nouveau-date-autre"
          value={form.scheduled_time}
          min={minDate}
          onChange={(e) => update("scheduled_time", e.target.value)}
          className="field focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500 outline-none transition-all"
        />
        <p className="text-xs text-neutral-400 mt-1.5">{t.whenHint}</p>
      </div>
    </>
  );
}
