"use client";

import { useId } from "react";
import type { VehiculeProfil } from "@/hooks/useVehiclePrefill";
import type { ReturnTripForm } from "@/lib/returnTrips/formulaire";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import { Package, Banknote } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ReturnTripCapacitySectionProps {
  t: AppTranslationKeys["returnTrip"];
  vehicule: VehiculeProfil;
  setPartCapacite: Dispatch<SetStateAction<"tout" | "moitie" | null>>;
  update: (field: string, value: string) => void;
  partCapacite: "tout" | "moitie" | null;
  form: ReturnTripForm;
  instantBooking: boolean;
  setInstantBooking: Dispatch<SetStateAction<boolean>>;
}

/** Place disponible et prix demandé. */
export default function ReturnTripCapacitySection({
  t,
  vehicule,
  setPartCapacite,
  update,
  partCapacite,
  form,
  instantBooking,
  setInstantBooking,
}: ReturnTripCapacitySectionProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { t: textes } = useAppI18n();
  return (
    <>
      <div className="p-6 border-b border-line">
        <h3 className="text-[14px] font-bold text-ink-700 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Package className="w-4 h-4 text-blue-600" />
          {t.sectionCapacity}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor={`${uid}-capacite`}
              className="block text-xs font-medium text-neutral-500 mb-1.5"
            >
              {t.capacityLabel}
            </label>
            {/* T1.2 — saisie 4 : la place restante par choix tactile. Les
                  parts sont appliquées à la capacité du profil, ce qui évite au
                  transporteur de calculer un tonnage restant de tête. Le champ
                  texte reste disponible pour préciser librement. */}
            {vehicule.disponible && (
              <div className="flex gap-2 mb-2">
                {(
                  [
                    { cle: "tout", label: textes.ecrans.retours.toutLeCamion },
                    { cle: "moitie", label: textes.ecrans.retours.laMoitie },
                  ] as const
                ).map((choix) => (
                  <button
                    key={choix.cle}
                    type="button"
                    data-testid={`retours-nouveau-capacite-${choix.cle}`}
                    onClick={() => {
                      setPartCapacite(choix.cle);
                      const facteur = choix.cle === "tout" ? 1 : 0.5;
                      const morceaux: string[] = [];
                      if (vehicule.capaciteKg !== null) {
                        morceaux.push(
                          `${Math.round(vehicule.capaciteKg * facteur * 10) / 10} kg`,
                        );
                      }
                      if (vehicule.capaciteM3 !== null) {
                        morceaux.push(
                          `${Math.round(vehicule.capaciteM3 * facteur * 100) / 100} m³`,
                        );
                      }
                      update(
                        "available_capacity",
                        morceaux.join(" · ") || choix.label,
                      );
                    }}
                    className={`flex-1 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all focus:ring-2 focus:ring-blue-600/20 outline-none ${
                      partCapacite === choix.cle
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-neutral-200 text-neutral-700 hover:border-blue-500 hover:bg-blue-50"
                    }`}
                  >
                    {choix.label}
                  </button>
                ))}
              </div>
            )}
            <input
              id={`${uid}-capacite`}
              type="text"
              data-testid="retours-nouveau-capacite-preciser"
              value={form.available_capacity}
              onChange={(e) => {
                // Une saisie libre reprend la main : on cesse de déduire la
                // capacité structurée d'une part, faute de savoir la lire.
                setPartCapacite(null);
                update("available_capacity", e.target.value);
              }}
              placeholder={t.capacityPlaceholder}
              className="field focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500 outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`${uid}-prix`}
              className="block text-xs font-medium text-neutral-500 mb-1.5 flex items-center gap-1"
            >
              <Banknote className="w-3.5 h-3.5" />
              {t.priceLabel}
            </label>
            <input
              id={`${uid}-prix`}
              type="number"
              value={form.price_tnd_min}
              onChange={(e) => update("price_tnd_min", e.target.value)}
              placeholder={t.pricePlaceholder}
              className="field focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500 outline-none"
            />
          </div>
        </div>

        {/* D11 — instant booking opt-in */}
        <label className="mt-4 flex items-start gap-3 p-3 bg-warning-50 rounded-tile cursor-pointer">
          <input
            type="checkbox"
            checked={instantBooking}
            onChange={(e) => setInstantBooking(e.target.checked)}
            className="mt-0.5 rounded"
          />
          <span className="text-sm text-neutral-700">
            <span className="font-semibold block">{t.instantBookingLabel}</span>
            <span className="text-xs text-neutral-500">
              {t.instantBookingHint}
            </span>
          </span>
        </label>
      </div>
    </>
  );
}
