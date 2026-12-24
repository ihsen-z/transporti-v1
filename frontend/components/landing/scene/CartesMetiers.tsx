"use client";

import React from "react";
import { Check } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";
import { useVilles } from "@/lib/i18n/textesServeur";
import { METIERS, type CleMetier } from "./metiers";
import { ICONES_METIERS, useScenePartagee } from "./SceneMetiersContexte";

/* -------------------------------------------------------------------------- */
/*  Les trois métiers — rangée de cartes sous le héros                        */
/*                                                                            */
/*  Une carte par métier : ce qu'on envoie, un trajet d'exemple, le paiement  */
/*  en espèces. Le bouton remonte à la scène du héros et la joue pour ce      */
/*  métier. Aucun bouton orange : l'action de la page reste dans le héros.    */
/* -------------------------------------------------------------------------- */

export function CartesMetiers() {
  const { t } = useAppI18n();
  const l = t.landing;
  const s = l.scene;
  const { trajet } = useVilles();
  const { montrer } = useScenePartagee();

  const noms: Record<CleMetier, string> = {
    goods: s.goods,
    parcels: s.parcels,
    moving: s.moving,
  };
  const textes: Record<CleMetier, string> = {
    goods: s.goodsText,
    parcels: s.parcelsText,
    moving: s.movingText,
  };

  return (
    <section className="bg-app py-16 lg:py-20" aria-labelledby="titre-metiers">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <h2
            id="titre-metiers"
            className="mb-4 text-[28px] font-extrabold tracking-title text-ink-900 sm:text-[34px]"
          >
            {s.cardsTitle}
          </h2>
          <p className="mx-auto max-w-2xl text-[16px] leading-[1.55] text-ink-500">
            {s.cardsSubtitle}
          </p>
        </div>

        <ul className="grid list-none gap-4 md:grid-cols-3">
          {METIERS.map((m) => {
            const Icone = ICONES_METIERS[m.cle];
            return (
              <li key={m.cle} className="card flex flex-col gap-3 p-5">
                <span className="grid h-11 w-11 place-items-center rounded-chip bg-blue-50 text-blue-700">
                  <Icone className="h-6 w-6" strokeWidth={2} aria-hidden />
                </span>
                <h3 className="text-[17px] font-bold tracking-title text-ink-900">
                  {noms[m.cle]}
                </h3>
                <p className="text-[15px] leading-[1.55] text-ink-500">
                  {textes[m.cle]}
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="tag tag--gray tabular text-ink-700">
                    {trajet(m.depart, m.arrivee)}
                    {" · "}
                    {interpolate(s.distance, { km: m.km })}
                  </span>
                  <span className="tag tag--green text-ink-700">
                    <Check
                      className="h-3.5 w-3.5 text-green-500"
                      strokeWidth={2.6}
                      aria-hidden
                    />
                    {l.pivotTrust1}
                  </span>
                </div>
                {/* Trois boutons au même texte : le nom du métier les distingue
                    pour un lecteur d'écran. */}
                <button
                  type="button"
                  onClick={() => montrer(m.cle)}
                  aria-label={`${s.seeRoute} : ${noms[m.cle]}`}
                  className="btn-base btn-outline-on-light mt-auto min-h-[44px] text-[14px] text-blue-700"
                >
                  {s.seeRoute}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export default CartesMetiers;
