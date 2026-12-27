import type { VehiculeProfil } from "@/hooks/useVehiclePrefill";
import type { ReturnTripForm } from "@/lib/returnTrips/formulaire";
import type { useToast } from "@/components/ui/Toast";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { useState } from "react";
import {
  adresseParDefaut,
  composerCapacite,
} from "@/lib/returnTrips/formulaire";
import { publishReturnTrip } from "@/lib/services/returnTrips";
import {
  capaciteStructuree,
  dateMinimale,
  signalerRefus,
} from "./returnTripSubmitHelpers";

interface useReturnTripSubmitOptions {
  partCapacite: "tout" | "moitie" | null;
  vehicule: VehiculeProfil;
  setForm: Dispatch<SetStateAction<ReturnTripForm>>;
  form: ReturnTripForm;
  submitting: boolean;
  setSubmitting: Dispatch<SetStateAction<boolean>>;
  instantBooking: boolean;
  setSuccess: Dispatch<SetStateAction<boolean>>;
  showToast: ReturnType<typeof useToast>["showToast"];
  t: AppTranslationKeys["returnTrip"];
  router: AppRouterInstance;
  allT: AppTranslationKeys;
}

/** Mise en forme de la capacité et publication du trajet retour. */
export function useReturnTripSubmit({
  partCapacite,
  vehicule,
  setForm,
  form,
  submitting,
  setSubmitting,
  instantBooking,
  setSuccess,
  showToast,
  t,
  router,
  allT,
}: useReturnTripSubmitOptions) {
  // Sprint 5 — reverse matching: open classic requests on the corridor,
  // returned by the creation endpoint and shown on the success screen.
  const [matchingRequests, setMatchingRequests] = useState<
    {
      id: number;
      pickup_address: string;
      dropoff_address: string;
      scheduled_time?: string;
      price_tnd_min?: string | number | null;
      price_tnd_max?: string | number | null;
    }[]
  >([]);
  const [matchingCount, setMatchingCount] = useState(0);

  const update = (field: string, value: string) => {
    setForm((p) => ({ ...p, [field]: value }));
  };

  const minDate = dateMinimale();

  const canSubmit =
    form.pickup_governorate &&
    form.dropoff_governorate &&
    form.scheduled_time &&
    form.vehicle_type &&
    form.pickup_governorate !== form.dropoff_governorate;

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);

    try {
      const payload: Record<string, unknown> = {
        job_type: "TRANSPORT",
        pickup_address:
          form.pickup_address || adresseParDefaut(form.pickup_governorate),
        pickup_governorate: form.pickup_governorate,
        dropoff_address:
          form.dropoff_address || adresseParDefaut(form.dropoff_governorate),
        dropoff_governorate: form.dropoff_governorate,
        scheduled_time: new Date(form.scheduled_time).toISOString(),
        available_capacity: composerCapacite(
          form.vehicle_type,
          form.available_capacity,
        ),
        specifications: { vehicle_type: form.vehicle_type },
        description: form.description || "",
        instant_booking: instantBooking,
      };

      // B-2 (lot 1) — capacité structurée, en plus du libellé texte ci-dessus
      // qui reste la description lisible. Envoyée seulement quand elle est
      // réellement connue : un 0 rendrait le trajet invisible au matching.
      const { kg, m3 } = capaciteStructuree(partCapacite, vehicule);
      if (kg !== null) payload.available_capacity_kg = kg;
      if (m3 !== null) payload.available_capacity_m3 = m3;

      if (form.price_tnd_min)
        payload.price_tnd_min = parseFloat(form.price_tnd_min);

      const created =
        await publishReturnTrip<(typeof matchingRequests)[number]>(payload);
      setSuccess(true);
      showToast("success", t.successMsg);

      // Sprint 5 — reverse matching: show open requests on this corridor
      const reqs = created?.matching_requests ?? [];
      setMatchingRequests(reqs);
      setMatchingCount(created?.matching_requests_count ?? reqs.length);
      // Auto-redirect only when there is nothing to monetize right away.
      // Destination : l'inventaire (T1.3), pour que le transporteur voie son
      // trajet en ligne et puisse le gérer. Pointait vers /jobs tant que
      // l'inventaire n'existait pas.
      if (!reqs.length) {
        setTimeout(() => router.push("/retours"), 2000);
      }
    } catch (e) {
      signalerRefus(e, t.errorPub, allT.common.kycLink, showToast);
    } finally {
      setSubmitting(false);
    }
  };

  return {
    matchingRequests,
    matchingCount,
    update,
    minDate,
    handleSubmit,
    canSubmit,
  };
}
