"use client";

import React from "react";
import { Loader2 } from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Button — primitive unique pour toutes les actions                         */
/*                                                                            */
/*  Design system « Ligne Vive » :                                            */
/*    - `cta`       VERT plein, texte foncé. UN SEUL par zone. C'est l'action */
/*                  que l'on veut voir cliquée (envoyer, publier, accepter).  */
/*    - `primary`   BLEU de marque plein. L'action normale d'un formulaire.   */
/*                  C'est le défaut tant que chaque écran n'a pas été trié    */
/*                  entre « action » (vert) et « secondaire » (contour).      */
/*    - `outline`   Fond blanc + contour. Action secondaire sur fond clair.   */
/*    - `ghost`     Sans fond. Action tertiaire sur fond clair.               */
/*    - `on-blue`   Action posée sur un fond sombre (bandeau, écran de nuit). */
/*    - `danger`    Rouge en teinte claire. Action destructrice.              */
/*                                                                            */
/*  Rappel de la règle : si une zone affiche déjà un bouton `cta`, tout le    */
/*  reste passe en `outline` ou `ghost`.                                      */
/*                                                                            */
/*  Le retour d'un appui est une légère réduction d'échelle (0,97), jamais    */
/*  un déplacement : le bouton ne doit pas bouger sous le doigt.              */
/* -------------------------------------------------------------------------- */

type ButtonVariant =
  | "cta"
  | "primary"
  | "secondary"
  | "danger"
  | "ghost"
  | "outline"
  | "on-blue";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Texte affiché pendant le chargement (défaut : children) */
  loadingLabel?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  /* Action principale — vert plein. Le texte est en encre presque noire :
     du blanc sur ce vert ne passerait pas le seuil de contraste. */
  cta: "bg-action text-sur-action hover:bg-action-survol active:bg-action-presse active:scale-[0.97] focus-visible:ring-blue-700",

  /* Action normale — bleu de marque (blanc dessus : 5,98:1) */
  primary:
    "bg-blue-700 text-white hover:bg-blue-800 active:scale-[0.97] focus-visible:ring-blue-700",

  /* Action secondaire neutre sur fond clair */
  secondary:
    "bg-neutral-100 text-neutral-700 hover:bg-neutral-200 active:scale-[0.97] focus-visible:ring-blue-700",

  /* Destructive — rouge en teinte claire, jamais en aplat plein */
  danger:
    "bg-error-50 text-error-600 border-[1.5px] border-error-600 hover:bg-error-100 active:scale-[0.97] focus-visible:ring-error-600",

  /* Tertiaire sans fond */
  ghost:
    "text-blue-700 hover:bg-blue-50 active:scale-[0.97] focus-visible:ring-blue-700",

  /* Contour sur fond clair */
  outline:
    "bg-white text-ink-900 border-[1.5px] border-line-strong hover:bg-app hover:border-blue-700 active:scale-[0.97] focus-visible:ring-blue-700",

  /* Sur fond sombre : bandeau d'encre ou écran de nuit */
  "on-blue":
    "bg-white/[0.10] text-white border-[1.5px] border-white/40 hover:bg-white/[0.18] active:scale-[0.97] focus-visible:ring-white/70",
};

/* Hauteurs de la charte : 56px pour une action pleine largeur, 44px ailleurs.
   Tous les boutons sont des pilules. Même la taille `sm` garde 44px de haut :
   c'est la cible minimale pour un doigt (WCAG 2.5.5) ; seuls le texte et les
   marges rétrécissent. */
const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[44px] px-4 text-[13px] rounded-cta gap-1.5",
  md: "min-h-[44px] px-5 text-[14.5px] rounded-cta gap-2",
  lg: "min-h-[56px] px-7 text-[16.5px] rounded-cta gap-2",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      loadingLabel,
      fullWidth = false,
      disabled,
      className = "",
      children,
      type = "button",
      ...rest
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={`inline-flex items-center justify-center whitespace-nowrap font-semibold
          transition-[transform,background-color,border-color] duration-vif ease-standard
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2
          disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100
          ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]}
          ${fullWidth ? "w-full" : ""} ${className}`}
        {...rest}
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
        {loading ? (loadingLabel ?? children) : children}
      </button>
    );
  },
);

export default Button;
