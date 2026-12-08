import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";
import { colors } from "./design/ligne-vive/couleurs-tailwind";
import {
  borderRadius,
  boxShadow,
  fontFamily,
  fontSize,
  fontWeight,
  letterSpacing,
} from "./design/ligne-vive/formes";
import {
  animation,
  keyframes,
  transitionDuration,
  transitionTimingFunction,
} from "./design/ligne-vive/motion";
import { NUIT, JOUR } from "./design/ligne-vive/palette";
import { variablesRacine } from "./design/ligne-vive/variables-css";

/* ==========================================================================
   TRANSPORTI — DESIGN SYSTEM « LIGNE VIVE »
   ==========================================================================

   Ce fichier ne contient plus de valeurs : il assemble les jetons rangés dans
   `design/ligne-vive/`.
     palette.ts            les couleurs et leurs rôles (jour et nuit)
     couleurs-tailwind.ts  les échelles exposées aux classes Tailwind
     formes.ts             typographie, rayons, élévations
     motion.ts             durées, courbes, animations
     variables-css.ts      les mêmes jetons, en variables CSS pour globals.css

   Trois règles de la charte :
     1. Un seul bouton vert plein par zone, toujours avec un texte foncé.
     2. Le prix s'écrit en encre ; seule l'économie est verte.
     3. Le mouvement dit une cause : rien ne bouge pour décorer.
   ========================================================================== */

/* Un aplat écrit comme une image de fond : Tailwind range `bg-band` et
   `bg-immersive` dans `background-image`, qui n'accepte pas une couleur nue. */
const aplat = (couleur: string): string =>
  `linear-gradient(${couleur}, ${couleur})`;

const config: Config = {
  /* Le mode sombre reste piloté par la classe `.dark` : seule la console
     d'administration l'utilise aujourd'hui. */
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors,
      fontFamily,
      fontSize,
      fontWeight,
      letterSpacing,
      borderRadius,
      boxShadow,

      spacing: {
        "0": "0",
        "1": "0.25rem", // 4px
        "2": "0.5rem", // 8px
        "3": "0.75rem", // 12px
        "4": "1rem", // 16px — gap applicatif
        "5": "1.25rem", // 20px — gouttière d'écran
        "5.5": "1.375rem", // 22px
        "6": "1.5rem", // 24px — gap immersif
        "8": "2rem",
        "10": "2.5rem",
        "12": "3rem",
        "13": "3.25rem", // 52px — hauteur de champ
        "14": "3.5rem", // 56px — hauteur d'un bouton pleine largeur
        "16": "4rem",
        "20": "5rem",
        "21.5": "5.375rem", // 86px — hauteur de nav basse
        "24": "6rem",
        "32": "8rem",
      },

      /* Les fonds d'écran sont des aplats : plus aucun dégradé. */
      backgroundImage: {
        immersive: aplat(NUIT.fond),
        "immersive-onboarding": aplat(NUIT.fond),
        band: aplat(JOUR.encre),
        skeleton: "linear-gradient(90deg,#E1E7ED 25%,#F5F8FA 50%,#E1E7ED 75%)",
      },

      /* Durées Ligne Vive (`duration-vif`, `duration-lent`…) à côté des
         valeurs chiffrées que le code existant emploie déjà. */
      transitionDuration: {
        "75": "75ms",
        "100": "100ms",
        "120": "120ms",
        "150": "150ms",
        "180": "180ms",
        "200": "200ms",
        "260": "260ms",
        "300": "300ms",
        "500": "500ms",
        "700": "700ms",
        "1000": "1000ms",
        ...transitionDuration,
      },
      transitionTimingFunction: {
        sheet: transitionTimingFunction.sortie,
        enter: transitionTimingFunction.sortie,
        ...transitionTimingFunction,
      },

      zIndex: {
        "0": "0",
        "10": "10",
        "20": "20",
        "30": "30",
        "40": "40",
        "50": "50",
        sidebar: "35",
        dropdown: "1000",
        sticky: "1020",
        fixed: "1030",
        "modal-backdrop": "1040",
        modal: "1050",
        popover: "1060",
        tooltip: "1070",
      },

      animation: {
        /* Animations Ligne Vive */
        ...animation,
        /* Noms historiques, ré-ancrés sur les durées et courbes Ligne Vive */
        "fade-in-up": `entre 320ms ${transitionTimingFunction.sortie} both`,
        "fade-in": `fadeIn 220ms ${transitionTimingFunction.sortie} both`,
        "slide-in-r": `glisse 320ms ${transitionTimingFunction.sortie} both`,
        "count-up": `entre 320ms ${transitionTimingFunction.sortie} both`,
        "scale-in": `scaleIn 220ms ${transitionTimingFunction.sortie} both`,
        "sheet-up": `sheetUp 320ms ${transitionTimingFunction.sortie} both`,
        shimmer: "shimmer 1.2s linear infinite",
        "progress-fill": "progressFill 0.6s ease-out both",
        /* `float` était une boucle décorative : la charte n'en garde aucune. */
        float: "none",
      },
      keyframes: {
        ...keyframes,
        fadeIn: { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.97)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        sheetUp: {
          "0%": { transform: "translateY(100%)" },
          "100%": { transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        progressFill: { "0%": { width: "0%" } },
      },
    },
  },
  plugins: [
    /* Injecte les jetons en variables CSS sur `:root`, pour que les classes
       de `globals.css` lisent la même source que les classes Tailwind. */
    plugin(({ addBase }) => {
      addBase({ ":root": variablesRacine });
    }),
  ],
};
export default config;
