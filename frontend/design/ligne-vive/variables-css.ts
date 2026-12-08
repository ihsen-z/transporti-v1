import { BLUE, GREEN, NEUTRAL, ORANGE, RED, JOUR, NUIT } from "./palette";
import { borderRadius, ELEVATIONS, fontFamily } from "./formes";
import { COURBES, DUREES } from "./motion";

/* ==========================================================================
   LIGNE VIVE — VARIABLES CSS
   ==========================================================================

   `globals.css` écrit ses classes de composants avec des variables CSS
   (`var(--blue-700)`, `var(--radius-card)`…). Avant, ces variables étaient
   recopiées à la main dans la feuille de style : la palette existait donc en
   deux exemplaires qui pouvaient diverger.

   Ici elles sont CALCULÉES à partir des jetons TypeScript, puis injectées
   dans `:root` par le greffon déclaré dans `tailwind.config.ts`. Il n'y a
   plus qu'une source.

   Les noms historiques (`--blue-700`, `--orange-500`, `--bg-app`…) sont
   conservés pour que les classes existantes continuent de fonctionner.
   Les noms `--lv-*` sont les rôles de Ligne Vive, à utiliser en code neuf.
   ========================================================================== */

const ms = (valeur: number): string => `${valeur}ms`;

/** Variables posées sur `:root` (thème de jour). */
export const variablesRacine: Record<string, string> = {
  /* --- Rôles Ligne Vive ------------------------------------------------ */
  "--lv-fond": JOUR.fond,
  "--lv-surface": JOUR.surface,
  "--lv-surface-teintee": JOUR.surfaceTeintee,
  "--lv-encre": JOUR.encre,
  "--lv-encre-secondaire": JOUR.encreSecondaire,
  "--lv-bordure-champ": JOUR.bordureChamp,
  "--lv-filet": JOUR.filet,
  "--lv-marque": JOUR.marque,
  "--lv-action": JOUR.action,
  "--lv-action-survol": JOUR.actionSurvol,
  "--lv-action-presse": JOUR.actionPresse,
  "--lv-sur-action": JOUR.surAction,
  "--lv-ligne": JOUR.ligne,
  "--lv-gain": JOUR.gain,
  "--lv-alerte": JOUR.alerte,
  "--lv-erreur": JOUR.erreur,
  "--lv-focus": JOUR.focus,

  /* Thème de nuit : utilisé tel quel par les écrans immersifs. */
  "--lv-nuit-fond": NUIT.fond,
  "--lv-nuit-surface": NUIT.surface,
  "--lv-nuit-filet": NUIT.filet,
  "--lv-nuit-bordure-champ": NUIT.bordureChamp,
  "--lv-nuit-encre-secondaire": NUIT.encreSecondaire,
  "--lv-nuit-action": NUIT.action,
  "--lv-nuit-action-survol": NUIT.actionSurvol,
  "--lv-nuit-focus": NUIT.focus,

  /* --- Noms historiques : marque --------------------------------------- */
  "--blue-900": BLUE[900],
  "--blue-800": BLUE[800],
  "--blue-700": BLUE[700],
  "--blue-600": BLUE[600],

  /* --- Noms historiques : attention (l'orange n'est plus l'action) ----- */
  "--orange-500": ORANGE[500],
  "--orange-600": ORANGE[600],

  /* --- Noms historiques : valeur --------------------------------------- */
  "--green-500": GREEN[500],
  "--green-300": GREEN[300],

  /* --- Noms historiques : neutres clairs ------------------------------- */
  "--bg-app": JOUR.fond,
  "--surface": JOUR.surface,
  "--border": JOUR.filet,
  "--border-strong": JOUR.bordureChamp,
  "--ink-900": JOUR.encre,
  "--ink-500": JOUR.encreSecondaire,
  "--ink-300": NEUTRAL[400],

  /* --- Texte posé sur un fond sombre ----------------------------------- */
  "--on-blue-100": "#FFFFFF",
  "--on-blue-200": BLUE[100],
  "--on-blue-300": BLUE[200],

  /* --- Info ------------------------------------------------------------ */
  "--info-bg": BLUE[50],
  "--info-ink": BLUE[800], // 6,63:1 sur la teinte

  /* --- Alias historiques (ne plus étendre) ----------------------------- */
  "--color-brand": BLUE[700],
  "--color-brand-deep": BLUE[900],
  "--color-brand-light": BLUE[600],
  "--color-primary": BLUE[700],
  "--color-primary-light": BLUE[600],
  "--color-primary-dark": BLUE[800],
  "--color-accent": GREEN[500],
  "--color-accent-light": GREEN[300],
  "--color-accent-dark": GREEN[600],
  "--color-cta": JOUR.action,
  "--color-cta-light": GREEN[400],
  "--color-cta-dark": JOUR.actionSurvol,
  "--color-neutral-50": NEUTRAL[50],
  "--color-neutral-100": NEUTRAL[100],
  "--color-neutral-200": NEUTRAL[200],
  "--color-neutral-300": NEUTRAL[300],
  "--color-neutral-400": NEUTRAL[400],
  "--color-neutral-500": NEUTRAL[500],
  "--color-neutral-600": NEUTRAL[600],
  "--color-neutral-700": NEUTRAL[700],
  "--color-neutral-800": NEUTRAL[800],
  "--color-neutral-900": NEUTRAL[900],
  "--color-success": GREEN[500],
  "--color-warning": ORANGE[500],
  "--color-error": RED[500],
  "--color-info": BLUE[600],

  /* --- Fonds d'écran : des aplats, plus de dégradé ---------------------- */
  "--gradient-immersive": NUIT.fond,
  "--gradient-onboarding": NUIT.fond,
  "--gradient-band": JOUR.encre,

  /* --- Typographie ------------------------------------------------------ */
  "--font-sans": fontFamily.sans
    .map((nom) => (nom.includes(" ") ? `"${nom}"` : nom))
    .join(", "),
  "--font-weight-normal": "400",
  "--font-weight-medium": "500",
  "--font-weight-semibold": "500",
  "--font-weight-bold": "600",
  "--font-weight-extrabold": "600",

  /* --- Rayons ----------------------------------------------------------- */
  "--radius-tag": borderRadius.tag,
  "--radius-chip": borderRadius.chip,
  "--radius-field": borderRadius.field,
  "--radius-cta": borderRadius.cta,
  "--radius-tile": borderRadius.tile,
  "--radius-card": borderRadius.card,
  "--radius-glass": borderRadius.glass,
  "--radius-sheet": borderRadius.sheet,
  "--radius-band": borderRadius.band,
  "--radius-device": borderRadius.device,
  "--radius-full": "9999px",

  /* --- Ombres ----------------------------------------------------------- */
  "--shadow-glass": ELEVATIONS.e3Nuit,
  "--shadow-card": ELEVATIONS.e1,
  "--shadow-card-hover": ELEVATIONS.e2,
  "--shadow-cta": ELEVATIONS.e1,
  "--shadow-blue": ELEVATIONS.e1,
  "--shadow-device": "0 30px 70px rgba(20,38,63,0.30)",
  "--shadow-sm": ELEVATIONS.e1,
  "--shadow-md": ELEVATIONS.e2,
  "--shadow-lg": ELEVATIONS.e2,
  "--shadow-xl": ELEVATIONS.e3,

  /* --- Gouttières ------------------------------------------------------- */
  "--gutter": "20px",
  "--gap-app": "16px",
  "--gap-immersive": "24px",

  /* --- Mouvement -------------------------------------------------------- */
  "--lv-d-appui": ms(DUREES.appui),
  "--lv-d-vif": ms(DUREES.vif),
  "--lv-d-base": ms(DUREES.base),
  "--lv-d-lent": ms(DUREES.lent),
  "--lv-d-compte": ms(DUREES.compte),
  "--lv-d-voyage": ms(DUREES.voyage),
  "--lv-d-trace": ms(DUREES.trace),
  "--lv-c-sortie": COURBES.sortie,
  "--lv-c-standard": COURBES.standard,
  "--lv-c-deplacement": COURBES.deplacement,
  "--lv-c-trace": COURBES.trace,
  "--lv-c-rebond": COURBES.rebond,
  /* Noms historiques, ré-ancrés sur les durées Ligne Vive. */
  "--dur-press": ms(DUREES.vif),
  "--dur-focus": ms(DUREES.vif),
  "--dur-enter": ms(DUREES.lent),
  "--dur-sheet": ms(DUREES.lent),
  "--ease-sheet": COURBES.sortie,
  "--ease-enter": COURBES.sortie,

  /* --- Empilement ------------------------------------------------------- */
  "--z-dropdown": "1000",
  "--z-sticky": "1020",
  "--z-fixed": "1030",
  "--z-modal-backdrop": "1040",
  "--z-modal": "1050",
  "--z-popover": "1060",
  "--z-tooltip": "1070",
};
