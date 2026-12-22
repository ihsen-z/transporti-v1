"use client";

import React from "react";
import { Boxes, Package, RotateCcw, Sofa, type LucideIcon } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";
import { useVilles } from "@/lib/i18n/textesServeur";
import { METIERS, type CleMetier } from "./metiers";
import { useSceneMetiers } from "./useSceneMetiers";
import { SceneDessin } from "./SceneDessin";
import { SceneSuivi } from "./SceneSuivi";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — carte de verre du héros de l'accueil            */
/*                                                                            */
/*  On choisit ce qu'on envoie (marchandises, colis, déménagement) et la      */
/*  scène se rejoue : le camion charge, roule, puis livre contre le code.     */
/*                                                                            */
/*  Ce composant ne fait qu'assembler : les données sont dans `metiers.ts`,   */
/*  le déroulé dans `useSceneMetiers`, le dessin dans `SceneDessin` et le     */
/*  suivi dans `SceneSuivi`. Aucun bouton orange ici : l'action de l'écran    */
/*  reste celle du héros.                                                     */
/* -------------------------------------------------------------------------- */

const ICONES: Record<CleMetier, LucideIcon> = {
  goods: Boxes,
  parcels: Package,
  moving: Sofa,
};

export function SceneMetiers() {
  const { t } = useAppI18n();
  const s = t.landing.scene;
  const { ville } = useVilles();
  const { cadre, metier: cle, phase, saut, jouer } = useSceneMetiers("goods");

  const metier = METIERS.find((m) => m.cle === cle) ?? METIERS[0];
  const depart = ville(metier.depart);
  const arrivee = ville(metier.arrivee);
  const valeurs = { from: depart, to: arrivee, km: metier.km };

  const noms: Record<CleMetier, string> = {
    goods: s.goods,
    parcels: s.parcels,
    moving: s.moving,
  };
  const phrases: Record<CleMetier, string> = {
    goods: s.goodsLine,
    parcels: s.parcelsLine,
    moving: s.movingLine,
  };
  const descriptions: Record<CleMetier, string> = {
    goods: s.goodsAlt,
    parcels: s.parcelsAlt,
    moving: s.movingAlt,
  };
  // Une annonce par temps de la scène, pour les lecteurs d'écran.
  const annonces = ["", s.liveLoad, s.liveDrive, s.liveDone];

  return (
    <section
      ref={cadre}
      aria-label={s.title}
      className={`glass flex flex-col gap-4 ${saut ? "scene--saut" : ""}`}
    >
      {/* Les trois choix tiennent sur une ligne : chacun prend la place de
          son texte, et l'icône n'apparaît que là où la carte est assez large. */}
      <div
        role="group"
        aria-label={s.choose}
        className="flex flex-wrap gap-1.5"
      >
        {METIERS.map((m) => {
          const Icone = ICONES[m.cle];
          const choisi = m.cle === cle;
          return (
            <button
              key={m.cle}
              type="button"
              aria-pressed={choisi}
              onClick={() => jouer(m.cle)}
              className={`focus-ring-on-blue inline-flex min-h-[44px] flex-auto items-center justify-center gap-1.5 rounded-chip border px-2 text-[13px] font-semibold sm:px-3 ${
                choisi
                  ? "border-white bg-white text-blue-700"
                  : "border-white/30 bg-white/[0.16] text-white hover:bg-white/[0.24]"
              }`}
            >
              <Icone
                className="hidden h-[18px] w-[18px] sm:max-md:block lg:block"
                strokeWidth={2}
                aria-hidden
              />
              {noms[m.cle]}
            </button>
          );
        })}
      </div>

      {/* Hauteur réservée pour deux lignes : la carte ne bouge pas quand la
          phrase change de longueur d'un métier à l'autre. */}
      <p className="min-h-[2.9em] text-[15px] font-semibold leading-[1.45]">
        {phrases[cle]}
      </p>

      <SceneDessin
        metier={metier}
        phase={phase}
        description={interpolate(descriptions[cle], valeurs)}
      />

      <SceneSuivi
        depart={depart}
        arrivee={arrivee}
        distance={interpolate(s.distance, { km: metier.km })}
        phase={phase}
        textes={{
          etapes: [s.stepLoad, s.stepDrive, s.stepDeliver],
          fait: s.stateDone,
          enCours: s.stateCurrent,
          aVenir: s.stateNext,
          code: s.code,
          paye: s.paidCash,
        }}
        action={
          <button
            type="button"
            aria-label={s.replay}
            onClick={() => jouer(cle)}
            className="focus-ring-on-blue grid h-11 w-11 place-items-center rounded-chip border border-white/30 bg-white/[0.16] text-white hover:bg-white/[0.24]"
          >
            <RotateCcw
              className="h-[18px] w-[18px]"
              strokeWidth={2}
              aria-hidden
            />
          </button>
        }
      />

      <p className="sr-only" aria-live="polite">
        {interpolate(annonces[phase], valeurs)}
      </p>
    </section>
  );
}

export default SceneMetiers;
