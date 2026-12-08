import { BLUE, GREEN, NEUTRAL, ORANGE, RED, JOUR } from "./palette";

/* ==========================================================================
   LIGNE VIVE — COULEURS EXPOSÉES À TAILWIND
   ==========================================================================

   Échelle canonique (à utiliser dans tout code neuf) :
     action / action-survol / action-presse / sur-action   le bouton principal
     ligne  gain                                           le trajet, l'économie
     blue-{50…900}   marque, liens, sélection, info
     ink-{900,700,500,300}   app  surface  line  line-strong

   Alias de compatibilité (code existant, ne plus étendre) :
     brand-*  primary-*  accent-*  cta-*  orange-*  neutral-*  slate-*  success-*

   ATTENTION — `orange-*` et `cta-*` désignent désormais l'ATTENTION, plus
   l'action. Un bouton d'action s'écrit `bg-action text-sur-action`.
   ========================================================================== */

export const colors = {
  /* --- Action : vert plein, texte foncé (5,38:1) ----------------------- */
  action: {
    DEFAULT: JOUR.action,
    survol: JOUR.actionSurvol,
    presse: JOUR.actionPresse,
  },
  "sur-action": JOUR.surAction,
  ligne: JOUR.ligne,
  gain: JOUR.gain,

  /* --- Échelles ---------------------------------------------------------- */
  blue: BLUE,
  green: GREEN,
  orange: ORANGE,
  red: RED,

  /* Encres sur fond clair */
  ink: {
    900: NEUTRAL[900], // titres, prix
    700: NEUTRAL[700],
    500: NEUTRAL[500], // texte secondaire
    300: NEUTRAL[400], // tertiaire : en grand seulement (3,67:1)
  },

  /* Texte posé sur un fond sombre (bandeau, écran immersif) */
  "on-blue": {
    100: "#FFFFFF",
    200: BLUE[100],
    300: BLUE[200],
  },

  /* Surfaces */
  app: JOUR.fond,
  surface: JOUR.surface,
  line: JOUR.filet, // filet décoratif
  "line-strong": JOUR.bordureChamp, // contour d'un champ ou d'un bouton secondaire

  /* --- Alias de compatibilité ------------------------------------------- */
  brand: {
    50: BLUE[50],
    100: BLUE[100],
    200: BLUE[200],
    300: BLUE[300],
    400: BLUE[400],
    500: BLUE[600],
    600: BLUE[700], // la couleur de marque
    700: BLUE[800], // son survol
    800: "#1A457E",
    900: BLUE[900],
  },
  primary: BLUE,
  accent: GREEN,
  cta: ORANGE,
  neutral: NEUTRAL,
  slate: NEUTRAL,

  /* --- Sémantique -------------------------------------------------------- */
  success: {
    light: GREEN[50],
    DEFAULT: GREEN[500],
    dark: GREEN[700],
    ...GREEN,
  },
  warning: {
    light: ORANGE[100],
    DEFAULT: ORANGE[500],
    dark: ORANGE[700],
    ...ORANGE,
  },
  error: {
    light: RED[50],
    DEFAULT: RED[500],
    dark: RED[600],
    ...RED,
  },
  info: {
    light: BLUE[50],
    DEFAULT: BLUE[600],
    dark: BLUE[700],
    bg: BLUE[50],
    ink: BLUE[800], // 6,63:1 sur la teinte
  },
};
