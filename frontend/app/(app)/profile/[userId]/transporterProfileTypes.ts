/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

export interface TransporterData {
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  is_verified: boolean;
  trust_score: number;
  rating: number;
  review_count: number;
  joined_at: string;
  service_areas: string[];
  specializations: string[];
  vehicle_type?: string;
  vehicle_capacity_kg?: number;
  completion_rate?: number;
  total_jobs_completed?: number;
  avg_response_time_min?: number;
  insurance_valid_until?: string;
  vehicle_photos?: string[];
  avatar_url?: string;
  bio?: string;
}

/* -------------------------------------------------------------------------- */
/*  Public Profile Page — Matching reference design                           */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/*  Governorates list                                                          */
/* -------------------------------------------------------------------------- */

export const GOVERNORATES = [
  "Tunis",
  "Ariana",
  "Ben Arous",
  "Manouba",
  "Nabeul",
  "Zaghouan",
  "Bizerte",
  "Béja",
  "Jendouba",
  "Le Kef",
  "Siliana",
  "Sousse",
  "Monastir",
  "Mahdia",
  "Sfax",
  "Kairouan",
  "Kasserine",
  "Sidi Bouzid",
  "Gabès",
  "Médenine",
  "Tataouine",
  "Gafsa",
  "Tozeur",
  "Kébili",
];

export const VEHICLE_TYPES = [
  "Camion bache",
  "Fourgon",
  "Pickup",
  "Camionnette",
  "Semi-remorque",
  "Camion frigorifique",
  "Plateau",
  "Autre",
];

/** Message bref affiché en haut de page après une action. */
export type SaveMessage = { type: "ok" | "err"; text: string } | null;
