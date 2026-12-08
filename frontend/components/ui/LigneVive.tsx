import React from "react";

/* -------------------------------------------------------------------------- */
/*  Ligne Vive — la grande ligne d'itinéraire, SIGNATURE DE LA CHARTE         */
/*                                                                            */
/*  Un anneau (départ), un trait courbe qui se trace, un point plein          */
/*  (arrivée). Les deux villes s'écrivent en arabe ET en français, comme sur  */
/*  un panneau : le même composant sert donc dans les deux langues.           */
/*                                                                            */
/*  Une seule grande ligne par vue. Dans une carte de liste, utiliser         */
/*  `RouteLine` (trait droit, plus léger à dessiner).                         */
/*                                                                            */
/*  Mouvement : le tracé se dessine en 900 ms à l'apparition (classe          */
/*  `lv-trace` de globals.css). Si la personne a demandé moins d'animations,  */
/*  la ligne s'affiche déjà tracée.                                           */
/* -------------------------------------------------------------------------- */

export interface VilleLigneVive {
  /** Nom en caractères latins, par exemple « Sfax » */
  nom: string;
  /** Nom en arabe, par exemple « صفاقس » */
  nomArabe: string;
}

export interface LigneViveProps {
  depart: VilleLigneVive;
  arrivee: VilleLigneVive;
  /** Distance posée sous l'arche, par exemple « 270 km » */
  distance?: string;
  /** `nuit` éclaircit le trait et les encres pour un fond sombre */
  surface?: "clair" | "nuit";
  className?: string;
}

/* La courbe est dessinée dans un repère de 1000 × 52 que le SVG étire sur
   toute la largeur disponible. `pathLength={1}` permet d'animer le tracé
   sans connaître sa longueur réelle. */
const COURBE = "M0 48 C 250 -8, 750 -8, 1000 48";

export function LigneVive({
  depart,
  arrivee,
  distance,
  surface = "clair",
  className = "",
}: LigneViveProps) {
  const nuit = surface === "nuit";
  const trait = nuit ? "var(--lv-nuit-action-survol)" : "var(--lv-ligne)";
  const encre = nuit ? "text-white" : "text-ink-900";
  const encreSecondaire = nuit ? "text-on-blue-300" : "text-ink-500";

  return (
    <div
      role="img"
      aria-label={`${depart.nom} → ${arrivee.nom}${distance ? `, ${distance}` : ""}`}
      className={`flex items-end gap-2.5 ${className}`}
    >
      {/* Départ : l'anneau est collé au début du trait */}
      <div className="flex flex-none flex-col items-end gap-1" aria-hidden>
        <span
          lang="ar"
          dir="rtl"
          className={`text-[14px] font-medium leading-[1.4] ${encreSecondaire}`}
        >
          {depart.nomArabe}
        </span>
        <span className={`text-[17px] font-semibold leading-[1.2] ${encre}`}>
          {depart.nom}
        </span>
        <span
          className="h-4 w-4 rounded-full border-[3px]"
          style={{ borderColor: trait }}
        />
      </div>

      <div className="relative mb-1.5 h-[52px] min-w-0 flex-1" aria-hidden>
        {/* En arabe le départ est à droite : la courbe est retournée pour
            que le tracé parte toujours du départ. */}
        <svg
          viewBox="0 0 1000 52"
          preserveAspectRatio="none"
          className="block h-[52px] w-full rtl:-scale-x-100"
        >
          <path
            className="lv-trace"
            d={COURBE}
            pathLength={1}
            fill="none"
            stroke={trait}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </svg>
        {distance && (
          <span
            dir="ltr"
            className={`tabular absolute left-1/2 top-[18px] -translate-x-1/2 whitespace-nowrap text-[13px] font-medium ${encreSecondaire}`}
          >
            {distance}
          </span>
        )}
      </div>

      {/* Arrivée : le point plein est collé à la fin du trait */}
      <div className="flex flex-none flex-col items-start gap-1" aria-hidden>
        <span
          lang="ar"
          dir="rtl"
          className={`text-[14px] font-medium leading-[1.4] ${encreSecondaire}`}
        >
          {arrivee.nomArabe}
        </span>
        <span className={`text-[17px] font-semibold leading-[1.2] ${encre}`}>
          {arrivee.nom}
        </span>
        <span className="h-4 w-4 rounded-full" style={{ background: trait }} />
      </div>
    </div>
  );
}

export default LigneVive;
