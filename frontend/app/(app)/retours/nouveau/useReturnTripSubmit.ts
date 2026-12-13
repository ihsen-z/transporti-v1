import type { VehiculeProfil } from "@/hooks/useVehiclePrefill";
import type { ReturnTripForm } from "./returnTripFormConfig";
import type { useToast } from "@/components/ui/Toast";
import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { useState } from "react";
import {
  ApiError,
  getApiErrorCode,
  getApiErrorReason,
  isKycRequired,
} from "@/lib/api/client";
import { publishReturnTrip } from "@/lib/services/returnTrips";

interface useReturnTripSubmitOptions {
  partCapacite: "tout" | "moitie" | null;
  vehicule: VehiculeProfil;
  setForm: Dispatch<SetStateAction<ReturnTripForm>>;
  form: ReturnTripForm;
  submitting: boolean;
  setSubmitting: Dispatch<SetStateAction<boolean>>;
  VEHICLE_TYPES: { value: string; label: string; desc: string }[];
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
  VEHICLE_TYPES,
  instantBooking,
  setSuccess,
  showToast,
  t,
  router,
  allT,
}: useReturnTripSubmitOptions) {
  // Capacité structurée envoyée au backend (B-2). Dérivée de la part choisie
  // appliquée à la capacité du véhicule. Reste `null` quand le profil ne porte
  // pas la donnée — on n'invente jamais un chiffre, et le volume n'est jamais
  // déduit du poids.
  const capaciteStructuree = (): {
    kg: number | null;
    m3: number | null;
  } => {
    if (partCapacite === null) return { kg: null, m3: null };
    const facteur = partCapacite === "tout" ? 1 : 0.5;
    return {
      kg:
        vehicule.capaciteKg !== null
          ? Math.round(vehicule.capaciteKg * facteur * 10) / 10
          : null,
      m3:
        vehicule.capaciteM3 !== null
          ? Math.round(vehicule.capaciteM3 * facteur * 100) / 100
          : null,
    };
  };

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

  // Minimum date = 2h from now (more flexible for return trips)
  const minDate = new Date(Date.now() + 2 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16);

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
          form.pickup_address || `Centre ${form.pickup_governorate}`,
        pickup_governorate: form.pickup_governorate,
        dropoff_address:
          form.dropoff_address || `Centre ${form.dropoff_governorate}`,
        dropoff_governorate: form.dropoff_governorate,
        scheduled_time: new Date(form.scheduled_time).toISOString(),
        available_capacity: `${VEHICLE_TYPES.find((v) => v.value === form.vehicle_type)?.label || form.vehicle_type} — ${form.available_capacity || "Capacité non précisée"}`,
        specifications: { vehicle_type: form.vehicle_type },
        description: form.description || "",
        instant_booking: instantBooking,
      };

      // B-2 (lot 1) — capacité structurée, en plus du libellé texte ci-dessus
      // qui reste la description lisible. Envoyée seulement quand elle est
      // réellement connue : un 0 rendrait le trajet invisible au matching.
      const { kg, m3 } = capaciteStructuree();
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
      if (e instanceof ApiError && e.body) {
        // Refus à code stable (KYC_REQUIRED, COMMISSION_DEBT_LIMIT) : le motif
        // lisible du serveur, pas la liste brute de tous les champs du corps.
        // KYC manquant : lien direct vers la page des documents.
        const msg = getApiErrorCode(e)
          ? (getApiErrorReason(e) ?? t.errorPub)
          : typeof e.body === "object"
            ? Object.values(e.body as Record<string, string[]>)
                .flat()
                .join(", ")
            : String(e.body);
        showToast(
          "error",
          msg,
          isKycRequired(e)
            ? { label: allT.common.kycLink, href: "/documents" }
            : undefined,
        );
      } else {
        showToast("error", t.errorPub);
      }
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
