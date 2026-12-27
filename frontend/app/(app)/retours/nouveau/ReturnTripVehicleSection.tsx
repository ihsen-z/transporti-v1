"use client";

import type { ReturnTripForm } from "@/lib/returnTrips/formulaire";
import { type AppTranslationKeys, useAppI18n } from "@/lib/i18n/useAppI18n";

import { Truck } from "lucide-react";

interface ReturnTripVehicleSectionProps {
  t: AppTranslationKeys["returnTrip"];
  VEHICLE_TYPES: { value: string; label: string; desc: string }[];
  update: (field: string, value: string) => void;
  form: ReturnTripForm;
}

/** Véhicule utilisé pour le trajet. */
export default function ReturnTripVehicleSection({
  t,
  VEHICLE_TYPES,
  update,
  form,
}: ReturnTripVehicleSectionProps) {
  // `vt.label` reste en français : il est enregistré dans l'annonce.
  const vehicules: Record<string, string> =
    useAppI18n().t.ecrans.retours.vehicules;
  return (
    <>
      <div className="p-6 border-b border-line">
        <h3 className="text-[14px] font-bold text-ink-700 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Truck className="w-4 h-4 text-blue-600" />
          {t.sectionVehicle}
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {VEHICLE_TYPES.map((vt) => (
            <button
              key={vt.value}
              type="button"
              onClick={() => update("vehicle_type", vt.value)}
              className={`text-start px-3.5 py-3 rounded-xl border-2 transition-all duration-200 ${
                form.vehicle_type === vt.value
                  ? "border-blue-600 bg-blue-50 shadow-sm shadow-blue-100"
                  : "border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50"
              }`}
            >
              <div
                className={`text-sm font-semibold ${form.vehicle_type === vt.value ? "text-blue-700" : "text-neutral-700"}`}
              >
                {vehicules[vt.value] ?? vt.label}
              </div>
              <div className="text-[11px] text-neutral-400 mt-0.5">
                {vt.desc}
              </div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
