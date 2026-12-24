import React from "react";
import { Check } from "lucide-react";
import { CODE_EXEMPLE } from "./metiers";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — LA PREUVE DE LIVRAISON                          */
/*                                                                            */
/*  Quatre cases vides pendant le trajet ; à la livraison, le code s'y pose   */
/*  chiffre par chiffre, puis « Payé en espèces » apparaît. Le vert porte     */
/*  ici la valeur (ce qui est accompli), jamais une action.                   */
/* -------------------------------------------------------------------------- */

interface ScenePreuveProps {
  livre: boolean;
  /** « Code de livraison » */
  libelle: string;
  /** « Payé en espèces » */
  paye: string;
  /** Bouton « Rejouer » des écrans étroits (sur grand écran il est en haut) */
  action?: React.ReactNode;
}

export function ScenePreuve({
  livre,
  libelle,
  paye,
  action,
}: ScenePreuveProps) {
  return (
    // Les cases et l'étiquette gardent leur place avant et après : rien ne
    // saute quand le code apparaît.
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:flex-none">
      <span className="text-[12.5px] font-semibold text-on-blue-200">
        {libelle}
      </span>
      {/* Les chiffres se lisent de gauche à droite, même en arabe. */}
      <span className="flex gap-1.5" dir="ltr" aria-hidden>
        {CODE_EXEMPLE.map((chiffre, i) => (
          <span
            key={`${i}-${livre}`}
            className={`tabular grid h-12 w-10 place-items-center rounded-chip text-[20px] font-extrabold ${
              livre
                ? "animate-pop border-[1.5px] border-white bg-white/[0.22]"
                : "border border-dashed border-white/40 bg-white/10"
            }`}
            style={livre ? { animationDelay: `${260 + i * 80}ms` } : undefined}
          >
            {livre ? chiffre : ""}
          </span>
        ))}
      </span>
      <span
        className="scene-livre tag tag--on-blue text-green-300"
        style={{
          opacity: livre ? 1 : 0,
          transform: livre ? "translateY(0)" : "translateY(8px)",
          transitionDelay: livre ? "640ms" : "0ms",
        }}
        aria-hidden
      >
        <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
        {paye}
      </span>
      {action && <span className="ms-auto flex-none lg:hidden">{action}</span>}
    </div>
  );
}

export default ScenePreuve;
