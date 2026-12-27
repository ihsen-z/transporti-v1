"use client";

import { useId } from "react";
import type { ReturnTripForm } from "@/lib/returnTrips/formulaire";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";

import { MapPin, ArrowRight, Info } from "lucide-react";
import { GOVERNORATES } from "@/lib/returnTrips/formulaire";
import { useVilles } from "@/lib/i18n/textesServeur";

interface ReturnTripRouteSectionProps {
  t: AppTranslationKeys["returnTrip"];
  form: ReturnTripForm;
  update: (field: string, value: string) => void;
}

/** Départ et destination du trajet retour. */
export default function ReturnTripRouteSection({
  t,
  form,
  update,
}: ReturnTripRouteSectionProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { ville } = useVilles();
  return (
    <>
      <div className="p-6 border-b border-line">
        <h3 className="text-[14px] font-bold text-ink-700 uppercase tracking-wider mb-4 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-blue-600" />
          {t.sectionRoute}
        </h3>

        <div className="flex items-center gap-3">
          {/* Départ */}
          <div className="flex-1">
            <label
              htmlFor={`${uid}-depart`}
              className="block text-xs font-medium text-neutral-500 mb-1.5"
            >
              {t.pickupGov}
            </label>
            <select
              id={`${uid}-depart`}
              data-testid="retours-nouveau-depart"
              value={form.pickup_governorate}
              onChange={(e) => update("pickup_governorate", e.target.value)}
              className="field focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500 outline-none transition-all appearance-none cursor-pointer"
            >
              <option value="">{t.chooseGov}</option>
              {GOVERNORATES.map((g) => (
                <option
                  key={g}
                  value={g}
                  disabled={g === form.dropoff_governorate}
                >
                  {ville(g)}
                </option>
              ))}
            </select>
          </div>

          {/* Arrow */}
          <div className="pt-5 flex-shrink-0">
            <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center">
              <ArrowRight className="w-4 h-4 text-blue-700 rtl:-scale-x-100" />
            </div>
          </div>

          {/* Destination */}
          <div className="flex-1">
            <label
              htmlFor={`${uid}-arrivee`}
              className="block text-xs font-medium text-neutral-500 mb-1.5"
            >
              {t.dropoffGov}
            </label>
            <select
              id={`${uid}-arrivee`}
              data-testid="retours-nouveau-arrivee"
              value={form.dropoff_governorate}
              onChange={(e) => update("dropoff_governorate", e.target.value)}
              className="field focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500 outline-none transition-all appearance-none cursor-pointer"
            >
              <option value="">{t.chooseGov}</option>
              {GOVERNORATES.map((g) => (
                <option
                  key={g}
                  value={g}
                  disabled={g === form.pickup_governorate}
                >
                  {ville(g)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Same governorate error */}
        {form.pickup_governorate &&
          form.dropoff_governorate &&
          form.pickup_governorate === form.dropoff_governorate && (
            <p className="text-xs text-error-500 mt-2 flex items-center gap-1">
              <Info className="w-3 h-3" /> {t.sameGovError}
            </p>
          )}

        {/* Optional address details */}
        <div className="grid grid-cols-2 gap-3 mt-3">
          <input
            type="text"
            value={form.pickup_address}
            onChange={(e) => update("pickup_address", e.target.value)}
            placeholder={t.pickupAddr}
            className="px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500 outline-none"
          />
          <input
            type="text"
            value={form.dropoff_address}
            onChange={(e) => update("dropoff_address", e.target.value)}
            placeholder={t.dropoffAddr}
            className="px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500 outline-none"
          />
        </div>
      </div>
    </>
  );
}
