"use client";

import React, { createContext, useContext } from "react";
import { Boxes, Package, Sofa, type LucideIcon } from "lucide-react";
import type { CleMetier } from "./metiers";
import {
  useSceneMetiers,
  type SceneMetiers as EtatScene,
} from "./useSceneMetiers";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — ÉTAT PARTAGÉ                                    */
/*                                                                            */
/*  La scène est dans le héros ; les trois cartes « métiers » sont plus bas   */
/*  dans la page et savent la rejouer. Les deux lisent le même état, posé     */
/*  une seule fois autour de la page par ce fournisseur.                      */
/* -------------------------------------------------------------------------- */

/** Une icône par métier, la même dans les onglets et sur les cartes. */
export const ICONES_METIERS: Record<CleMetier, LucideIcon> = {
  goods: Boxes,
  parcels: Package,
  moving: Sofa,
};

const Contexte = createContext<EtatScene | null>(null);

export function SceneMetiersProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const scene = useSceneMetiers("goods");
  return <Contexte.Provider value={scene}>{children}</Contexte.Provider>;
}

export function useScenePartagee(): EtatScene {
  const scene = useContext(Contexte);
  if (!scene) {
    // Erreur de montage, visible seulement en développement.
    throw new Error("SceneMetiersProvider");
  }
  return scene;
}
