import React from "react";
import type { Phase } from "./metiers";
import { SceneEtapes, type TextesEtapes } from "./SceneEtapes";
import { ScenePreuve } from "./ScenePreuve";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — LE SUIVI                                        */
/*                                                                            */
/*  Sous le dessin : la ligne d'itinéraire qui se remplit, les trois étapes,  */
/*  puis la preuve de livraison. Sur grand écran, étapes et preuve tiennent   */
/*  sur une même rangée.                                                      */
/* -------------------------------------------------------------------------- */

export interface TextesSuivi {
  etapes: TextesEtapes;
  code: string;
  paye: string;
}

interface SceneSuiviProps {
  depart: string;
  arrivee: string;
  distance: string;
  phase: Phase;
  textes: TextesSuivi;
  /** Bouton « Rejouer » des écrans étroits */
  action?: React.ReactNode;
}

export function SceneSuivi({
  depart,
  arrivee,
  distance,
  phase,
  textes,
  action,
}: SceneSuiviProps) {
  return (
    <div className="flex flex-col gap-3 lg:gap-4">
      {/* Ligne d'itinéraire : pointillés, puis trait vert qui avance avec le camion */}
      <div className="flex items-center gap-2.5 text-[14px] font-bold lg:text-[15px]">
        <span>{depart}</span>
        <span
          className="h-[9px] w-[9px] flex-none rounded-full bg-white"
          aria-hidden
        />
        <span className="relative h-[2px] flex-1" aria-hidden>
          <span className="absolute inset-0 border-t-[1.5px] border-dashed border-white/40" />
          <span
            className="scene-trait absolute inset-x-0 -top-px h-[3px] rounded-full bg-green-300"
            style={{ transform: `scaleX(${phase >= 2 ? 1 : 0})` }}
          />
        </span>
        <span className="tabular text-[12.5px] font-semibold text-on-blue-200">
          {distance}
        </span>
        <span
          className="h-[9px] w-[9px] flex-none rounded-full bg-green-500"
          aria-hidden
        />
        <span>{arrivee}</span>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-5">
        <SceneEtapes phase={phase} textes={textes.etapes} />
        <ScenePreuve
          livre={phase === 3}
          libelle={textes.code}
          paye={textes.paye}
          action={action}
        />
      </div>
    </div>
  );
}

export default SceneSuivi;
