// Position approximative du transporteur pendant une mission.
// Source : backend/logistics/position_sharing.py::position_state, servie dans
// le détail de la mission (`position`) et par les deux points d'entrée
// `jobs/<id>/position/` et `jobs/<id>/position/request/`.
//
// Aucune coordonnée ici, et c'est voulu : le serveur ne garde de la position
// exacte qu'une région et des valeurs arrondies.

/** Vers quoi roule le transporteur au moment du relevé. */
export type PositionLeg = 'TO_PICKUP' | 'TO_DROPOFF';

/** D'où vient le relevé : un jalon, un partage spontané, une réponse au client. */
export type PositionSource = 'MILESTONE' | 'MANUAL' | 'REQUEST';

export interface LastPositionDto {
  /** Code du chef-lieu le plus proche, à traduire par `nomVille`. */
  region: string;
  leg: PositionLeg;
  /** Kilomètres restants, arrondis à 5. `0` veut dire « moins de 5 km ». */
  remaining_km: number | null;
  /** Avancement de la livraison, arrondi à 5 %. */
  progress_pct: number | null;
  source: PositionSource;
  created_at: string;
}

export interface PositionStateDto {
  last: LastPositionDto | null;
  /** Le client a demandé la position et attend la réponse. */
  request_pending: boolean;
  requested_at: string | null;
  /** Avant cette date, le client ne peut pas redemander. `null` : il le peut. */
  next_request_at: string | null;
}

export interface PositionResponseDto {
  position: PositionStateDto;
}

/** Jalons que le transporteur déclare pendant la mission. */
export type Milestone = 'ARRIVED_PICKUP' | 'LOADED';
