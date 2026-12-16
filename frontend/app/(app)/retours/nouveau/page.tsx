"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

import { useToast } from "@/components/ui/Toast";
import { RotateCcw, Truck, ChevronLeft, CheckCircle, Info } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { useVehiclePrefill, libelleCapacite } from "@/hooks/useVehiclePrefill";
import { urlJob } from "@/lib/routes/jobs";
import { dateDepartRapide, resoudreGouvernorat } from "./returnTripFormConfig";
import { useReturnTripSubmit } from "./useReturnTripSubmit";
import ReturnTripRouteSection from "./ReturnTripRouteSection";
import ReturnTripDateSection from "./ReturnTripDateSection";
import ReturnTripVehicleSection from "./ReturnTripVehicleSection";
import ReturnTripCapacitySection from "./ReturnTripCapacitySection";
import ReturnTripSubmitBar from "./ReturnTripSubmitBar";
import { useVilles } from "@/lib/i18n/textesServeur";

/* ------------------------------------------------------------------ */
/*  Types de véhicules tunisiens                                       */
/* ------------------------------------------------------------------ */
// VEHICLE_TYPES are now constructed inside the component using translations

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function ReturnTripPage() {
  const { trajet: nomTrajet } = useVilles();
  const { t: allT } = useAppI18n();
  const t = allT.returnTrip;
  const typesVehicule: Record<string, string> = allT.ecrans.typesVehicule;

  const VEHICLE_TYPES = [
    { value: "camion", label: "Camion", desc: t.vehicleHeavy },
    { value: "camionnette", label: "Camionnette", desc: t.vehicleMedium },
    { value: "fourgon", label: "Fourgon", desc: t.vehicleCovered },
    { value: "pickup", label: "Pickup", desc: t.vehicleLight },
    { value: "remorque", label: "Remorque", desc: t.vehicleSpecial },
  ];

  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    pickup_governorate: "",
    dropoff_governorate: "",
    pickup_address: "",
    dropoff_address: "",
    scheduled_time: "",
    vehicle_type: "",
    available_capacity: "",
    price_tnd_min: "",
    description: "",
  });
  // D11 — instant booking opt-in (off by default)
  const [instantBooking, setInstantBooking] = useState(false);

  // T1.2 (lot 1) — pré-remplissage depuis le profil, extrait dans un hook.
  // Le véhicule et la capacité ne sont jamais ressaisis : c'est ce qui ramène
  // la publication à 4 saisies et rend tenable la promesse des 30 secondes.
  const { vehicule } = useVehiclePrefill();

  // Part de capacité choisie de façon tactile plutôt que saisie. `null` = le
  // transporteur préfère préciser lui-même.
  const [partCapacite, setPartCapacite] = useState<"tout" | "moitie" | null>(
    null,
  );

  useEffect(() => {
    if (!vehicule.disponible) return;
    setForm((prev) => {
      const next = { ...prev };
      if (!prev.vehicle_type && vehicule.type)
        next.vehicle_type = vehicule.type;
      if (!prev.available_capacity) {
        next.available_capacity = libelleCapacite(vehicule);
      }
      return next;
    });
  }, [vehicule]);

  // T4.4 — itinéraire pré-rempli par l'amorce de fin de mission. Le corridor
  // arrive déjà inversé (le transporteur a livré à `depuis`, il rentre vers
  // `vers`), et `quand=aujourdhui` évite la saisie de date. Un transporteur
  // venu de l'amorce n'a donc plus rien à saisir avant de publier.
  //
  // Les valeurs sont validées contre la liste des gouvernorats : un paramètre
  // d'URL arbitraire ne doit pas se retrouver dans le formulaire.
  useEffect(() => {
    const depuis = searchParams.get("depuis");
    const vers = searchParams.get("vers");
    const quand = searchParams.get("quand");

    setForm((prev) => {
      const next = { ...prev };
      const gouvernoratDepuis = resoudreGouvernorat(depuis);
      const gouvernoratVers = resoudreGouvernorat(vers);
      if (gouvernoratDepuis) next.pickup_governorate = gouvernoratDepuis;
      if (gouvernoratVers) next.dropoff_governorate = gouvernoratVers;
      if (quand === "aujourdhui" && !prev.scheduled_time) {
        next.scheduled_time = dateDepartRapide(0);
      }
      return next;
    });
  }, [searchParams]);

  // Capacité structurée envoyée au backend (B-2). Dérivée de la part choisie
  // appliquée à la capacité du véhicule. Reste `null` quand le profil ne porte
  // pas la donnée — on n'invente jamais un chiffre, et le volume n'est jamais
  // déduit du poids.
  const {
    matchingRequests,
    matchingCount,
    update,
    minDate,
    handleSubmit,
    canSubmit,
  } = useReturnTripSubmit({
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
  });

  /* ------------------------------------------------------------------ */
  /*  Success state                                                      */
  /* ------------------------------------------------------------------ */
  if (success) {
    return (
      <div
        data-testid="retours-nouveau-confirmation"
        className="min-h-[80vh] flex items-center justify-center p-6"
      >
        <div className="text-center max-w-md animate-fade-in">
          <div className="relative mx-auto w-20 h-20 mb-6">
            <div className="animate-pop relative w-20 h-20 bg-blue-700 rounded-full flex items-center justify-center shadow-lg shadow-blue-200">
              <CheckCircle className="w-10 h-10 text-white" />
            </div>
          </div>
          <h2 className="text-[21px] font-extrabold tracking-heading text-ink-900 mb-2">
            {t.successTitle}
          </h2>
          <p className="text-neutral-500 mb-6">{t.successDesc}</p>

          {/* Sprint 5 — reverse matching: monetize the trip right away */}
          {matchingRequests.length > 0 && (
            <div className="mb-6 text-start bg-blue-50 rounded-tile p-4">
              <p className="text-sm font-bold text-blue-800 mb-3">
                {matchingCount} {t.reverseMatchTitle}
              </p>
              <ul className="flex flex-col gap-2">
                {matchingRequests.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={urlJob(r.id, false)}
                      className="block bg-surface rounded-tile p-3 border border-blue-100 hover:border-blue-300 transition-colors"
                    >
                      <p className="text-sm font-medium text-neutral-900 truncate">
                        {nomTrajet(r.pickup_address, r.dropoff_address)}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {r.price_tnd_min || r.price_tnd_max
                          ? `${r.price_tnd_min ?? "?"} — ${r.price_tnd_max ?? "?"} TND`
                          : t.reverseMatchNoBudget}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-blue-700 mt-2">{t.reverseMatchHint}</p>
            </div>
          )}

          <div className="flex gap-3 justify-center">
            <Link
              href="/jobs"
              className="px-5 py-2.5 bg-blue-700 text-white rounded-xl font-semibold hover:bg-blue-700 transition-all"
            >
              {t.viewMissions}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /*  Form                                                               */
  /* ------------------------------------------------------------------ */
  return (
    <div className="max-w-2xl mx-auto px-4 py-6 lg:py-10">
      {/* Back button */}
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-700 mb-6 transition-colors"
      >
        <ChevronLeft className="w-4 h-4 rtl:-scale-x-100" />
        {t.backMissions}
      </Link>

      {/* Header — distinct purple identity */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold mb-4">
          <RotateCcw className="w-4 h-4" />
          {t.badgeReturn}
        </div>
        <h2 className="text-[21px] font-extrabold tracking-heading text-ink-900 tracking-tight mb-1">
          {t.pageTitle}
        </h2>
        <p className="text-neutral-500 text-sm">{t.pageSubtitle}</p>
      </div>

      {/* Info banner */}
      <div className="bg-blue-50 rounded-tile p-4 mb-8 flex gap-3">
        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-700">
          <p className="font-medium mb-1">{t.howItWorksTitle}</p>
          <ol className="flex flex-col gap-0.5 text-blue-700 list-decimal list-inside">
            <li>{t.howItWorks1}</li>
            <li>{t.howItWorks2}</li>
            <li>{t.howItWorks3}</li>
          </ol>
        </div>
      </div>

      {/* ============ FORM CARD ============ */}
      <div className="bg-surface rounded-card shadow-card shadow-sm overflow-hidden">
        {/* T1.2 — le véhicule vient du profil et n'est pas ressaisi. Présenté
            comme un fait acquis, pas comme un champ à remplir. */}
        {vehicule.disponible && (
          <div
            data-testid="retours-nouveau-vehicule-prerempli"
            className="mx-6 mt-6 px-4 py-3 rounded-xl bg-brand-50 border border-brand-600/20 flex items-center gap-3"
          >
            <Truck className="w-4 h-4 text-brand-600 shrink-0" />
            <p className="text-sm text-brand-700">
              <span className="font-semibold">
                {libelleCapacite({
                  ...vehicule,
                  libelle:
                    typesVehicule[vehicule.libelle ?? ""] ?? vehicule.libelle,
                })}
              </span>
              <span className="text-brand-600/70">
                {" "}
                {allT.ecrans.retours.depuisProfil}
              </span>
            </p>
          </div>
        )}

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
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
            rows={2}
            placeholder={t.notePlaceholder}
            className="field focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500 outline-none resize-none"
          />
        </div>
      </div>

      {/* ============ SUBMIT ============ */}
      <ReturnTripSubmitBar
        t={t}
        handleSubmit={handleSubmit}
        canSubmit={canSubmit}
        submitting={submitting}
      />

      {/* Missing fields helper */}
      {!canSubmit && form.pickup_governorate && (
        <div className="mt-4 text-xs text-neutral-400 text-end">
          {[
            !form.dropoff_governorate && allT.ecrans.retours.choisirDestination,
            !form.scheduled_time && allT.ecrans.retours.choisirDate,
            !form.vehicle_type && allT.ecrans.retours.choisirVehicule,
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
      )}
    </div>
  );
}
