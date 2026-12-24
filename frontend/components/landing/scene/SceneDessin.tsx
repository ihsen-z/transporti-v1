import React from "react";
import {
  CADRE,
  DEROULE,
  MONDE,
  type Cadrage,
  type Metier,
  type Phase,
} from "./metiers";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — LE DESSIN                                       */
/*                                                                            */
/*  Un trait blanc sur le dégradé bleu, comme les icônes de la charte.        */
/*  Rien ne s'anime ici directement : ce composant pose des positions, et les */
/*  classes `scene-*` de globals.css font glisser d'une position à l'autre.   */
/*  Seuls `transform` et `opacity` changent (charte, §7).                     */
/* -------------------------------------------------------------------------- */

/* Le haut de la caisse est à 150 ; le sol, sous les roues, à 261. Un objet
   posé au sol est donc 27 unités plus bas que le plancher de la caisse. */
const HAUT_CAISSE = 150;
const SOL_SOUS_PLANCHER = 27;
const VERRE = "rgba(255,255,255,0.14)";
const VERRE_OBJET = "rgba(255,255,255,0.22)";

interface SceneDessinProps {
  metier: Metier;
  phase: Phase;
  /** Ce que la scène montre, pour les lecteurs d'écran */
  description: string;
  /** « serre » : la caméra suit le camion ; « large » : tout le trajet */
  cadrage: Cadrage;
  /** Sert à n'afficher qu'un des deux cadrages selon la largeur d'écran */
  className?: string;
}

const deplace = (x: number, y: number): string => `translate(${x}px, ${y}px)`;

export function SceneDessin({
  metier,
  phase,
  description,
  cadrage,
  className = "",
}: SceneDessinProps) {
  const enRoute = phase >= 2;
  const livre = phase === 3;
  const large = cadrage === "large";
  // En cadrage large la caméra ne bouge pas : on voit le monde entier.
  const camera = large ? 0 : enRoute ? CADRE.aLArrivee : CADRE.auDepart;
  const largeurVue = large ? MONDE.largeur : CADRE.largeur;

  // Dans le repère du camion : au sol près du départ, puis dans la caisse,
  // puis soulevé et effacé quand il est déchargé.
  const placeObjet = (): string => {
    if (phase === 0) {
      return deplace(MONDE.attente - MONDE.depart, SOL_SOUS_PLANCHER);
    }
    return livre ? deplace(0, -10) : deplace(0, 0);
  };

  return (
    <div
      role="img"
      aria-label={description}
      className={`scene-dessin overflow-hidden rounded-tile ${className}`}
    >
      <svg
        viewBox={`0 ${CADRE.haut} ${largeurVue} ${CADRE.hauteur}`}
        className="block w-full"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <g className="scene-monde" style={{ transform: deplace(-camera, 0) }}>
          {/* La route */}
          <path
            d={`M20 268H${MONDE.largeur - 20}`}
            stroke="rgba(255,255,255,0.32)"
            strokeWidth={2}
            strokeDasharray="14 12"
          />
          <path
            d={metier.origine}
            fill="rgba(255,255,255,0.10)"
            style={{ transform: deplace(30, 171) }}
          />
          <path
            d={metier.destination}
            fill="rgba(255,255,255,0.10)"
            style={{ transform: deplace(MONDE.largeur - 120, 171) }}
          />

          {/* Ce qui a été livré : apparaît devant la destination */}
          <g
            style={{
              transform: deplace(MONDE.livre, HAUT_CAISSE + SOL_SOUS_PLANCHER),
            }}
          >
            {metier.objets.map((trace, i) => (
              <path
                key={`${metier.cle}-livre-${i}`}
                className="scene-livre"
                d={trace}
                fill={VERRE_OBJET}
                style={{
                  transform: livre ? deplace(0, 0) : deplace(0, 8),
                  opacity: livre ? 1 : 0,
                  transitionDelay: livre ? `${140 + i * 60}ms` : "0ms",
                }}
              />
            ))}
          </g>

          {/* Le camion et son chargement */}
          <g
            className="scene-camion"
            style={{
              transform: deplace(
                enRoute ? MONDE.arrivee : MONDE.depart,
                HAUT_CAISSE,
              ),
            }}
          >
            <rect width={150} height={84} rx={8} fill={VERRE} stroke="none" />
            {metier.objets.map((trace, i) => (
              <path
                key={`${metier.cle}-charge-${i}`}
                className="scene-objet"
                d={trace}
                fill={VERRE_OBJET}
                style={{
                  transform: placeObjet(),
                  opacity: livre ? 0 : 1,
                  transitionDelay:
                    phase === 1 ? `${i * DEROULE.ecartObjets}ms` : "0ms",
                }}
              />
            ))}
            <rect width={150} height={84} rx={8} />
            <path
              d="M154 84V40a6 6 0 0 1 6-6h18l24 26v24Z M164 42h12l14 16h-26Z"
              fill={VERRE}
            />
            <path d="M0 90H206" />
            {[36, 178].map((x) => (
              <g
                key={x}
                className="scene-roue"
                style={{ transform: `rotate(${enRoute ? 1080 : 0}deg)` }}
              >
                <circle cx={x} cy={98} r={13} fill="#0E2058" />
                <path d={`M${x} 87v22M${x - 11} 98h22`} />
              </g>
            ))}
          </g>
        </g>
      </svg>
    </div>
  );
}

export default SceneDessin;
