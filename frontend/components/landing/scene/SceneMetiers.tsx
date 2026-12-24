"use client";

import React from "react";
import { RotateCcw } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";
import { useVilles } from "@/lib/i18n/textesServeur";
import { METIERS, type CleMetier } from "./metiers";
import { useScenePartagee } from "./SceneMetiersContexte";
import { SceneOnglets } from "./SceneOnglets";
import { SceneDessin } from "./SceneDessin";
import { SceneSuivi } from "./SceneSuivi";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — carte de verre du héros de l'accueil            */
/*                                                                            */
/*  On choisit ce qu'on envoie (marchandises, colis, déménagement) et la      */
/*  scène se rejoue : le camion charge, roule, puis livre contre le code.     */
/*                                                                            */
/*  Deux cadrages du même dessin, choisis par la largeur d'écran : sur grand  */
/*  écran on voit tout le trajet ; ailleurs la caméra suit le camion.         */
/*  Aucun bouton orange ici : l'action de l'écran reste celle du héros.       */
/* -------------------------------------------------------------------------- */

const VERRE =
  "focus-ring-on-blue border border-white/30 bg-white/[0.16] text-white hover:bg-white/[0.24]";

export function SceneMetiers() {
  const { t } = useAppI18n();
  const s = t.landing.scene;
  const { ville } = useVilles();
  const { cadre, metier: cle, phase, saut, jouer } = useScenePartagee();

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
  const chargements: Record<CleMetier, string> = {
    goods: s.goodsLoad,
    parcels: s.parcelsLoad,
    moving: s.movingLoad,
  };
  const description = interpolate(descriptions[cle], valeurs);
  // Une annonce par temps de la scène, pour les lecteurs d'écran.
  const annonces = ["", s.liveLoad, s.liveDrive, s.liveDone];

  return (
    <section
      ref={cadre}
      tabIndex={-1}
      aria-label={s.title}
      className={`glass flex flex-col gap-4 outline-none ${saut ? "scene--saut" : ""}`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-5">
        <SceneOnglets
          libelle={s.choose}
          noms={noms}
          choisi={cle}
          surChoix={jouer}
          classeVerre={VERRE}
        />

        {/* Hauteur réservée pour deux lignes sur écran étroit : la carte ne
            bouge pas quand la phrase change de longueur. */}
        <p className="min-h-[2.9em] text-[15px] font-semibold leading-[1.45] lg:min-h-0 lg:flex-1">
          {phrases[cle]}
        </p>

        <button
          type="button"
          onClick={() => jouer(cle)}
          className={`hidden min-h-[44px] flex-none items-center gap-2 rounded-chip px-3.5 text-[14px] font-semibold lg:inline-flex ${VERRE}`}
        >
          <RotateCcw
            className="h-[18px] w-[18px]"
            strokeWidth={2}
            aria-hidden
          />
          {s.replayShort}
        </button>
      </div>

      <SceneDessin
        metier={metier}
        phase={phase}
        description={description}
        cadrage="serre"
        className="lg:hidden"
      />
      <SceneDessin
        metier={metier}
        phase={phase}
        description={description}
        cadrage="large"
        className="hidden lg:block"
      />

      <SceneSuivi
        depart={depart}
        arrivee={arrivee}
        distance={interpolate(s.distance, { km: metier.km })}
        phase={phase}
        textes={{
          etapes: {
            noms: [s.stepLoad, s.stepDrive, s.stepDeliver],
            details: [
              chargements[cle],
              interpolate(s.driveDetail, { km: metier.km }),
              s.deliverDetail,
            ],
            fait: s.stateDone,
            enCours: s.stateCurrent,
            aVenir: s.stateNext,
          },
          code: s.code,
          paye: s.paidCash,
        }}
        action={
          <button
            type="button"
            aria-label={s.replay}
            onClick={() => jouer(cle)}
            className={`grid h-11 w-11 place-items-center rounded-chip ${VERRE}`}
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
