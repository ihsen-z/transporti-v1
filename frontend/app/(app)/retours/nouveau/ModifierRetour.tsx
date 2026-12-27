"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, RotateCcw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import {
  getReturnTripToEdit,
  type TrajetAModifier,
} from "@/lib/services/returnTrips";
import ModifierRetourFormulaire from "./ModifierRetourFormulaire";

type Etat = TrajetAModifier | { etat: "chargement" } | { etat: "panne" };

/** Édition d'un trajet publié : charge le trajet, puis ouvre le formulaire. */
export default function ModifierRetour({
  identifiant,
}: {
  identifiant: string;
}) {
  const { t } = useAppI18n();
  const textes = t.ecrans.retours;
  const utilisateurId = useAuth().user?.id;
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });

  const charger = useCallback(async () => {
    if (!/^[1-9]\d*$/.test(identifiant)) {
      setEtat({ etat: "introuvable" });
      return;
    }
    if (utilisateurId === undefined) return;
    setEtat({ etat: "chargement" });
    try {
      setEtat(await getReturnTripToEdit(Number(identifiant), utilisateurId));
    } catch {
      setEtat({ etat: "panne" });
    }
  }, [identifiant, utilisateurId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 lg:py-10">
      <Link
        href="/retours"
        className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-700 mb-6 transition-colors"
      >
        <ChevronLeft className="w-4 h-4 rtl:-scale-x-100" />
        {textes.titre}
      </Link>

      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold mb-4">
          <RotateCcw className="w-4 h-4" />
          {t.returnTrip.badgeReturn}
        </div>
        <h2 className="text-[21px] font-extrabold tracking-heading text-ink-900 mb-1">
          {textes.modifierTitre}
        </h2>
        <p className="text-neutral-500 text-sm">{textes.modifierSousTitre}</p>
      </div>

      {etat.etat === "chargement" && (
        <div className="skeleton h-96 rounded-card" aria-busy="true" />
      )}

      {etat.etat === "pret" && (
        <ModifierRetourFormulaire trajet={etat.trajet} />
      )}

      {(etat.etat === "introuvable" || etat.etat === "verrouille") && (
        <div
          data-testid={`retours-modifier-${etat.etat}`}
          className="border border-neutral-200 rounded-xl p-8 text-center"
        >
          <p className="font-semibold text-neutral-900 mb-5">
            {etat.etat === "introuvable"
              ? textes.modifierIntrouvable
              : textes.modifierVerrouille}
          </p>
          <Link
            href="/retours"
            className="btn-base min-h-[44px] rounded-cta bg-blue-700 px-4 text-[14.5px] text-white shadow-blue transition-colors duration-120 hover:bg-blue-800 active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
          >
            {textes.modifierRetourListe}
          </Link>
        </div>
      )}

      {etat.etat === "panne" && (
        <div className="border border-neutral-200 rounded-xl p-6 text-center">
          <p className="text-neutral-700">{textes.modifierPanne}</p>
          <button
            type="button"
            onClick={() => void charger()}
            className="mt-3 px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-blue-700/30 outline-none"
          >
            {t.common.retry}
          </button>
        </div>
      )}
    </div>
  );
}
