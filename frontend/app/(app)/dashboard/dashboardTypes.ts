/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export interface ClientStats {
  active_jobs: number;
  total_offers_received: number;
  completed_jobs: number;
  pending_offers: number;
}

export interface TransporterStats {
  available_missions: number;
  active_offers: number;
  completed_jobs: number;
  /** K4 — gains confirmés (escrow libéré), source unique B2 */
  total_earnings: number;
  /** K11 — net des missions livrées en attente de confirmation */
  earnings_pending?: number;
  /** K10 — solde disponible du portefeuille */
  wallet_available?: number;
  verification_status: string;
  average_rating: number | null;
  completion_rate: number | null;
  profile_completion?: number;
  /** K12 (pivot) — remplissage des trajets retour */
  return_trips_published?: number;
  return_trips_filled?: number;
  fill_rate?: number | null;
  km_transformed?: number;
}

export interface RecentJob {
  id: number;
  job_type: string;
  status: string;
  pickup_address: string;
  dropoff_address: string;
  scheduled_time: string;
  offer_count?: number;
  /** Nature du job — construit son URL canonique sans le recharger. */
  is_return_trip?: boolean;
}
