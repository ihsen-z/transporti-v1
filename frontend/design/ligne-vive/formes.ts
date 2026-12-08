/* ==========================================================================
   LIGNE VIVE — TYPOGRAPHIE, RAYONS, ÉLÉVATIONS
   ==========================================================================

   Une seule famille, Readex Pro, couvre le latin ET l'arabe : même graisse et
   même hauteur d'œil dans les deux écritures. Elle est chargée dans
   `app/layout.tsx` et exposée par la variable CSS `--font-readex`.

   Les NOMS de crans (`rounded-card`, `shadow-card`, `text-price`…) sont ceux
   que le code utilise déjà : seules leurs valeurs changent.
   ========================================================================== */

/** Pile de polices. Les replis gardent l'arabe lisible si Readex Pro manque. */
export const fontFamily = {
  sans: [
    "var(--font-readex)",
    "Readex Pro",
    "Noto Sans Arabic",
    "Segoe UI",
    "system-ui",
    "sans-serif",
  ],
};

/* La charte n'emploie que trois graisses : 400 pour le texte, 500 pour les
   libellés et les boutons, 600 pour les titres et les prix. Le code existant
   écrit `font-semibold`, `font-bold` et `font-extrabold` un peu partout :
   ces trois classes sont ramenées sur les deux graisses fortes de la charte,
   ce qui évite de retoucher chaque page. */
export const fontWeight = {
  normal: "400",
  medium: "500",
  semibold: "500",
  bold: "600",
  extrabold: "600",
};

type TailleRole = [
  string,
  { lineHeight: string; letterSpacing?: string; fontWeight?: string },
];

/** Échelle typographique. Plancher à 12 px : rien ne s'écrit plus petit. */
export const fontSize: Record<string, TailleRole> = {
  "2xs": ["0.75rem", { lineHeight: "1.05rem" }], // 12px — plancher
  xs: ["0.75rem", { lineHeight: "1.05rem" }], // 12px
  sm: ["0.8125rem", { lineHeight: "1.2rem" }], // 13px
  base: ["0.9375rem", { lineHeight: "1.5" }], // 15px — corps
  lg: ["1.0625rem", { lineHeight: "1.45" }], // 17px
  xl: ["1.3125rem", { lineHeight: "1.3" }], // 21px
  "2xl": ["1.5rem", { lineHeight: "1.25" }], // 24px
  "3xl": ["1.75rem", { lineHeight: "1.2" }], // 28px
  "4xl": ["2.125rem", { lineHeight: "1.15" }], // 34px
  "5xl": ["2.75rem", { lineHeight: "1.15" }], // 44px
  "6xl": ["3.5rem", { lineHeight: "1.1" }], // 56px
  "7xl": ["4.5rem", { lineHeight: "1.05" }], // 72px

  /* Rôles nommés — titres et prix en graisse 600. */
  "screen-title": [
    "1.75rem",
    { lineHeight: "1.2", letterSpacing: "-0.02em", fontWeight: "600" },
  ],
  "band-title": [
    "1.3125rem",
    { lineHeight: "1.25", letterSpacing: "-0.01em", fontWeight: "600" },
  ],
  hero: [
    "2.125rem",
    { lineHeight: "1.15", letterSpacing: "-0.02em", fontWeight: "600" },
  ],
  price: [
    "1.75rem",
    { lineHeight: "1.1", letterSpacing: "-0.01em", fontWeight: "600" },
  ], // 28px
  "card-title": ["1rem", { lineHeight: "1.3", fontWeight: "600" }],
  "field-label": ["0.8125rem", { lineHeight: "1.2", fontWeight: "500" }], // 13px
  meta: ["0.75rem", { lineHeight: "1.2", fontWeight: "500" }], // 12px
  "nav-label": ["0.75rem", { lineHeight: "1", fontWeight: "500" }], // 12px
};

/* L'arabe ne supporte aucun resserrement : ces valeurs ne s'appliquent
   qu'aux titres latins (voir la règle RTL dans globals.css). */
export const letterSpacing = {
  title: "-0.02em",
  heading: "-0.01em",
  cta: "0",
};

/** Rayons : 12 pour un champ, 18 pour une carte, 24 pour un panneau, et la
    pilule pour tout ce qui se clique. */
export const borderRadius = {
  none: "0",
  sm: "0.5rem", // 8px
  DEFAULT: "0.625rem", // 10px
  md: "0.75rem", // 12px
  lg: "0.75rem", // 12px — champ
  xl: "1rem", // 16px
  "2xl": "1.125rem", // 18px — carte
  "3xl": "1.5rem", // 24px — panneau
  full: "9999px",

  /* Rôles nommés */
  tag: "9999px", // une étiquette est une pilule
  chip: "12px",
  field: "12px",
  cta: "9999px", // un bouton est une pilule
  tile: "18px",
  card: "18px",
  glass: "24px",
  sheet: "24px",
  band: "24px",
  device: "42px",
};

/* Trois niveaux d'élévation, teintés par l'encre, jamais par du noir pur :
   e1 pose une carte, e2 la soulève au survol, e3 détache un panneau. */
export const ELEVATIONS = {
  e1: "0 1px 2px rgba(20,38,63,0.06)",
  e2: "0 6px 16px rgba(20,38,63,0.08), 0 2px 4px rgba(20,38,63,0.05)",
  e3: "0 20px 48px rgba(20,38,63,0.16), 0 6px 12px rgba(20,38,63,0.06)",
  e3Nuit: "0 24px 56px rgba(3,9,18,0.60)",
} as const;

export const boxShadow = {
  sm: ELEVATIONS.e1,
  DEFAULT: ELEVATIONS.e1,
  md: ELEVATIONS.e2,
  lg: ELEVATIONS.e2,
  xl: ELEVATIONS.e3,
  "2xl": ELEVATIONS.e3,
  inner: "inset 0 1px 2px rgba(20,38,63,0.06)",

  /* Rôles nommés. Les halos colorés sous les boutons ont disparu : un
     bouton d'action se reconnaît à sa couleur, pas à sa lueur. */
  glass: ELEVATIONS.e3Nuit,
  card: ELEVATIONS.e1,
  "card-hover": ELEVATIONS.e2,
  cta: ELEVATIONS.e1,
  "cta-active": "0 0 0 rgba(0,0,0,0)",
  blue: ELEVATIONS.e1,
  device: "0 30px 70px rgba(20,38,63,0.30)",
  nav: ELEVATIONS.e2,
  focus: "0 0 0 3px rgba(37,99,179,0.25)",
};
