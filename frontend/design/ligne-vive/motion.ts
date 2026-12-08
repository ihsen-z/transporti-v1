/* ==========================================================================
   LIGNE VIVE — MOUVEMENT
   ==========================================================================

   Le mouvement dit une cause et son effet : un trajet relie deux villes,
   une demande change d'état, un prix a bougé. Il ne décore jamais.

   Règles tenues par ces valeurs :
     - le retour d'un appui arrive en 80 ms ;
     - seuls `transform`, `opacity` et `stroke-dashoffset` s'animent
       (une couleur de fond est tolérée sur un petit élément, 140 ms au plus) ;
     - une carte se déplace de 8 px au maximum, un message de 12 px ;
     - une cascade décale ses éléments de 40 ms, six éléments au plus ;
     - la seule boucle autorisée est celle d'un chargement.
   ========================================================================== */

/** Durées nommées, en millisecondes. */
export const DUREES = {
  appui: 80, // pression d'un bouton
  vif: 140, // survol, focus, sorties courtes
  base: 220, // badge, message, relâchement
  lent: 320, // cartes, tri, ligne d'une carte
  compte: 500, // chiffres qui roulent
  voyage: 600, // d'un jalon de mission au suivant
  trace: 900, // tracé de la grande ligne — plafond absolu
} as const;

/** Courbes d'accélération nommées. */
export const COURBES = {
  sortie: "cubic-bezier(0.22, 1, 0.36, 1)", // tout ce qui arrive à l'écran
  depart: "cubic-bezier(0.4, 0, 1, 1)", // tout ce qui part
  standard: "cubic-bezier(0.2, 0, 0, 1)", // survol et focus
  deplacement: "cubic-bezier(0.65, 0, 0.35, 1)", // d'un point à un autre
  trace: "cubic-bezier(0.45, 0, 0.15, 1)", // la ligne : départ doux, arrivée posée
  rebond: "cubic-bezier(0.34, 1.3, 0.64, 1)", // réservé à la coche et au point d'arrivée
} as const;

/** Écart entre deux éléments d'une cascade, et nombre maximal d'éléments. */
export const CASCADE = { ecartMs: 40, plafond: 6 } as const;

const ms = (valeur: number): string => `${valeur}ms`;

/** Durées exposées à Tailwind : `duration-vif`, `duration-lent`, etc. */
export const transitionDuration: Record<string, string> = {
  appui: ms(DUREES.appui),
  vif: ms(DUREES.vif),
  base: ms(DUREES.base),
  lent: ms(DUREES.lent),
  compte: ms(DUREES.compte),
  voyage: ms(DUREES.voyage),
  trace: ms(DUREES.trace),
};

/** Courbes exposées à Tailwind : `ease-sortie`, `ease-deplacement`, etc. */
export const transitionTimingFunction: Record<string, string> = {
  sortie: COURBES.sortie,
  depart: COURBES.depart,
  standard: COURBES.standard,
  deplacement: COURBES.deplacement,
  trace: COURBES.trace,
  rebond: COURBES.rebond,
};

/** Images clés. Aucune n'anime la largeur, la hauteur ou une ombre. */
export const keyframes: Record<
  string,
  Record<string, Record<string, string>>
> = {
  /* Arrivée d'une carte ou d'une ligne de liste : 8 px, pas davantage. */
  entre: { from: { opacity: "0", transform: "translateY(8px)" } },
  /* Arrivée d'un message ou d'un panneau latéral : 12 px. Le sens suit la
     langue (--lv-sens vaut -1 en arabe, voir globals.css). */
  glisse: {
    from: {
      opacity: "0",
      transform: "translateX(calc(12px * var(--lv-sens, 1)))",
    },
  },
  /* Apparition d'une pastille de statut. */
  pop: { from: { opacity: "0", transform: "scale(0.6)" } },
  /* La ligne droite d'une carte s'étire depuis le départ. */
  etire: { from: { transform: "scaleX(0)" } },
  /* La grande ligne courbe se trace (le tracé doit avoir pathLength="1"). */
  trace: { from: { strokeDashoffset: "1" }, to: { strokeDashoffset: "0" } },
};

/** Animations prêtes à l'emploi : `animate-entre`, `animate-trace`, etc. */
export const animation: Record<string, string> = {
  entre: `entre ${ms(DUREES.lent)} ${COURBES.sortie} backwards`,
  glisse: `glisse ${ms(DUREES.lent)} ${COURBES.sortie} backwards`,
  pop: `pop ${ms(DUREES.base)} ${COURBES.sortie} backwards`,
  rebond: `pop ${ms(DUREES.base)} ${COURBES.rebond} backwards`,
  etire: `etire ${ms(DUREES.lent)} ${COURBES.trace} backwards`,
  trace: `trace ${ms(DUREES.trace)} ${COURBES.trace} backwards`,
};
