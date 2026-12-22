import React from "react";
import { Check } from "lucide-react";
import { CODE_EXEMPLE, type Phase } from "./metiers";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — LE SUIVI                                        */
/*                                                                            */
/*  Sous le dessin : la ligne d'itinéraire qui se remplit, les trois étapes   */
/*  qui passent au vert, puis le code de livraison et « Payé en espèces ».    */
/*  Le vert porte ici la valeur (ce qui est accompli), jamais une action.     */
/* -------------------------------------------------------------------------- */

export interface TextesSuivi {
  etapes: readonly [string, string, string];
  fait: string;
  enCours: string;
  aVenir: string;
  code: string;
  paye: string;
}

interface SceneSuiviProps {
  depart: string;
  arrivee: string;
  distance: string;
  phase: Phase;
  textes: TextesSuivi;
  /** Bouton posé au bout de la rangée du code (« Rejouer ») */
  action?: React.ReactNode;
}

/** Apparence d'une étape selon qu'elle est faite, en cours ou à venir. */
function styleEtape(numero: number, phase: Phase) {
  const faite = phase > numero || phase === 3;
  const enCours = phase === numero && !faite;
  if (faite)
    return {
      faite,
      enCours,
      classe: "border-green-300 bg-green-300 text-blue-900",
    };
  if (enCours)
    return { faite, enCours, classe: "border-white bg-white text-blue-900" };
  return {
    faite,
    enCours,
    classe: "border-white/30 bg-white/[0.14] text-white",
  };
}

export function SceneSuivi({
  depart,
  arrivee,
  distance,
  phase,
  textes,
  action,
}: SceneSuiviProps) {
  const livre = phase === 3;

  return (
    <div className="flex flex-col gap-3">
      {/* Ligne d'itinéraire : pointillés, puis trait vert qui avance avec le camion */}
      <div className="flex items-center gap-2.5 text-[14px] font-bold">
        <span>{depart}</span>
        <span
          className="h-[9px] w-[9px] flex-none rounded-full bg-white"
          aria-hidden
        />
        <span className="relative h-[2px] flex-1" aria-hidden>
          <span className="absolute inset-0 border-t-[1.5px] border-dashed border-white/40" />
          <span
            className="scene-trait absolute inset-x-0 -top-px h-[3px] rounded-full bg-green-300"
            style={{ transform: `scaleX(${phase >= 2 ? 1 : 0})` }}
          />
        </span>
        <span className="tabular text-[12.5px] font-semibold text-on-blue-200">
          {distance}
        </span>
        <span
          className="h-[9px] w-[9px] flex-none rounded-full bg-green-500"
          aria-hidden
        />
        <span>{arrivee}</span>
      </div>

      <ol className="flex list-none gap-2">
        {textes.etapes.map((nom, i) => {
          const { faite, enCours, classe } = styleEtape(i + 1, phase);
          return (
            <li
              key={nom}
              className={`min-w-0 flex-1 rounded-chip border px-2 py-2.5 text-center text-[13px] font-semibold ${classe}`}
            >
              <span className="tabular">{i + 1}.</span> {nom}
              <span className="sr-only">
                {" "}
                (
                {faite ? textes.fait : enCours ? textes.enCours : textes.aVenir}
                )
              </span>
            </li>
          );
        })}
      </ol>

      {/* Preuve de livraison. Les cases gardent leur place avant et après :
          rien ne saute quand le code apparaît. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[12.5px] font-semibold text-on-blue-200">
          {textes.code}
        </span>
        <span className="flex gap-1.5" dir="ltr" aria-hidden>
          {CODE_EXEMPLE.map((chiffre, i) => (
            <span
              key={`${i}-${livre}`}
              className={`tabular grid h-12 w-10 place-items-center rounded-chip text-[20px] font-extrabold ${
                livre
                  ? "animate-pop border-[1.5px] border-white bg-white/[0.22]"
                  : "border border-dashed border-white/40 bg-white/10"
              }`}
              style={
                livre ? { animationDelay: `${260 + i * 80}ms` } : undefined
              }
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
          {textes.paye}
        </span>
        {action && <span className="ms-auto flex-none">{action}</span>}
      </div>
    </div>
  );
}

export default SceneSuivi;
