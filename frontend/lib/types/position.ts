// Position approximative du transporteur pendant une mission.
// Source : backend/logistics/position_sharing.py::position_state.
//
// Aucune coordonnée, et c'est voulu : le serveur ne garde de la position
// exacte qu'une région et des valeurs arrondies.

/** Vers quoi roule le transporteur au moment du relevé. */
export type PositionLeg = "TO_PICKUP" | "TO_DROPOFF";

export interface LastPosition {
  /** Chef-lieu de gouvernorat le plus proche, à traduire par `ville()`. */
  region: string;
  leg: PositionLeg;
  /** Kilomètres restants, arrondis à 5. `0` veut dire « moins de 5 km ». */
  remaining_km: number | null;
  /** Avancement de la livraison, arrondi à 5 %. */
  progress_pct: number | null;
  source: "MILESTONE" | "MANUAL" | "REQUEST";
  created_at: string;
}

export interface PositionState {
  last: LastPosition | null;
  /** Le client a demandé la position et attend la réponse. */
  request_pending: boolean;
  requested_at: string | null;
  /** Avant cette date, le client ne peut pas redemander. */
  next_request_at: string | null;
}
