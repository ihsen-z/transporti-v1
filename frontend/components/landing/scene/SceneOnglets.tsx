import React from "react";
import { METIERS, type CleMetier } from "./metiers";
import { ICONES_METIERS } from "./SceneMetiersContexte";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — LE CHOIX DU MÉTIER                              */
/*                                                                            */
/*  Trois boutons à bascule : marchandises, colis, déménagement. Ils tiennent */
/*  sur une ligne : chacun prend la place de son texte, et l'icône n'apparaît */
/*  qu'à partir de la tablette, là où la carte est assez large.               */
/* -------------------------------------------------------------------------- */

interface SceneOngletsProps {
  /** Nom du groupe pour les lecteurs d'écran */
  libelle: string;
  noms: Record<CleMetier, string>;
  choisi: CleMetier;
  surChoix: (cle: CleMetier) => void;
  /** Apparence d'un bouton de verre non choisi */
  classeVerre: string;
}

export function SceneOnglets({
  libelle,
  noms,
  choisi,
  surChoix,
  classeVerre,
}: SceneOngletsProps) {
  return (
    <div
      role="group"
      aria-label={libelle}
      className="flex flex-wrap gap-1.5 lg:flex-none lg:gap-2"
    >
      {METIERS.map((m) => {
        const Icone = ICONES_METIERS[m.cle];
        const actif = m.cle === choisi;
        return (
          <button
            key={m.cle}
            type="button"
            aria-pressed={actif}
            onClick={() => surChoix(m.cle)}
            className={`inline-flex min-h-[44px] flex-auto items-center justify-center gap-1.5 rounded-chip px-2 text-[13px] font-semibold sm:px-3 lg:px-3.5 lg:text-[14px] ${
              actif
                ? "focus-ring-on-blue border border-white bg-white text-blue-700"
                : classeVerre
            }`}
          >
            <Icone
              className="hidden h-[18px] w-[18px] sm:block"
              strokeWidth={2}
              aria-hidden
            />
            {noms[m.cle]}
          </button>
        );
      })}
    </div>
  );
}

export default SceneOnglets;
