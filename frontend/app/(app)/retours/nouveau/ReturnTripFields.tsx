"use client";

import type { Dispatch, SetStateAction } from "react";
import { Info } from "lucide-react";
import type { VehiculeProfil } from "@/hooks/useVehiclePrefill";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import {
  LIBELLES_VEHICULE,
  type ReturnTripForm,
} from "@/lib/returnTrips/formulaire";
import ReturnTripRouteSection from "./ReturnTripRouteSection";
import ReturnTripDateSection from "./ReturnTripDateSection";
import ReturnTripVehicleSection from "./ReturnTripVehicleSection";
import ReturnTripCapacitySection from "./ReturnTripCapacitySection";

interface ReturnTripFieldsProps {
  t: AppTranslationKeys["returnTrip"];
  form: ReturnTripForm;
  update: (field: string, value: string) => void;
  minDate: string;
  vehicule: VehiculeProfil;
  partCapacite: "tout" | "moitie" | null;
  setPartCapacite: Dispatch<SetStateAction<"tout" | "moitie" | null>>;
  instantBooking: boolean;
  setInstantBooking: Dispatch<SetStateAction<boolean>>;
}

/** Les champs d'un trajet retour, communs à la publication et à l'édition. */
export default function ReturnTripFields({
  t,
  form,
  update,
  minDate,
  vehicule,
  partCapacite,
  setPartCapacite,
  instantBooking,
  setInstantBooking,
}: ReturnTripFieldsProps) {
  const VEHICLE_TYPES = [
    { value: "camion", desc: t.vehicleHeavy },
    { value: "camionnette", desc: t.vehicleMedium },
    { value: "fourgon", desc: t.vehicleCovered },
    { value: "pickup", desc: t.vehicleLight },
    { value: "remorque", desc: t.vehicleSpecial },
  ].map((type) => ({ ...type, label: LIBELLES_VEHICULE[type.value] }));

  return (
    <>
      {/* ---------- Section 1: Itinéraire ---------- */}
      <ReturnTripRouteSection t={t} form={form} update={update} />

      {/* ---------- Section 2: Date ---------- */}
      <ReturnTripDateSection
        t={t}
        update={update}
        form={form}
        minDate={minDate}
      />

      {/* ---------- Section 3: Véhicule ---------- */}
      <ReturnTripVehicleSection
        t={t}
        VEHICLE_TYPES={VEHICLE_TYPES}
        update={update}
        form={form}
      />

      {/* ---------- Section 4: Capacité & Prix ---------- */}
      <ReturnTripCapacitySection
        t={t}
        vehicule={vehicule}
        setPartCapacite={setPartCapacite}
        update={update}
        partCapacite={partCapacite}
        form={form}
        instantBooking={instantBooking}
        setInstantBooking={setInstantBooking}
      />

      {/* ---------- Section 5: Note (optional) ---------- */}
      <div className="p-6">
        <h3 className="text-[14px] font-bold text-ink-700 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Info className="w-4 h-4 text-blue-600" />
          {t.sectionNote}
        </h3>
        <textarea
          data-testid="retours-nouveau-note"
          value={form.description}
          onChange={(e) => update("description", e.target.value)}
          rows={2}
          placeholder={t.notePlaceholder}
          className="field focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500 outline-none resize-none"
        />
      </div>
    </>
  );
}
