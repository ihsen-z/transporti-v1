import React from "react";
import type { Phase } from "./metiers";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — LES TROIS ÉTAPES                                */
/*                                                                            */
/*  Charger, rouler, livrer : chaque étape passe au blanc quand elle est en   */
/*  cours, puis au vert quand elle est faite. Sur grand écran une ligne de    */
/*  détail dit ce qui se passe (ce qu'on charge, la distance, le code).       */
/* -------------------------------------------------------------------------- */

export interface TextesEtapes {
  noms: readonly [string, string, string];
  details: readonly [string, string, string];
  fait: string;
  enCours: string;
  aVenir: string;
}

interface SceneEtapesProps {
  phase: Phase;
  textes: TextesEtapes;
}

/** Apparence d'une étape selon qu'elle est faite, en cours ou à venir. */
function styleEtape(
  numero: number,
  phase: Phase,
): { faite: boolean; enCours: boolean; classe: string } {
  const faite = phase > numero || phase === 3;
  const enCours = phase === numero && !faite;
  if (faite) {
    return {
      faite,
      enCours,
      classe: "border-green-300 bg-green-300 text-blue-900",
    };
  }
  if (enCours) {
    return { faite, enCours, classe: "border-white bg-white text-blue-900" };
  }
  return {
    faite,
    enCours,
    classe: "border-white/30 bg-white/[0.14] text-white",
  };
}

export function SceneEtapes({ phase, textes }: SceneEtapesProps) {
  return (
    <ol className="flex min-w-0 list-none gap-2 lg:flex-1">
      {textes.noms.map((nom, i) => {
        const { faite, enCours, classe } = styleEtape(i + 1, phase);
        const etat = faite
          ? textes.fait
          : enCours
            ? textes.enCours
            : textes.aVenir;
        return (
          <li
            key={nom}
            className={`min-w-0 flex-1 rounded-chip border px-2 py-2.5 text-center text-[13px] font-semibold lg:px-3 lg:py-2 lg:text-start lg:text-[14px] ${classe}`}
          >
            <span className="block">
              <span className="tabular">{i + 1}.</span> {nom}
              <span className="sr-only"> ({etat})</span>
            </span>
            <span className="tabular hidden text-[12px] font-medium lg:block">
              {textes.details[i]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default SceneEtapes;
