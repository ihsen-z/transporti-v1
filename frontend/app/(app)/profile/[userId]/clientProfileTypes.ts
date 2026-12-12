/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

export interface ClientData {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  joined_at: string;
  role: string;
  bio?: string;
  address_summary?: string;
  total_jobs_posted: number;
  completed_jobs: number;
  active_jobs: number;
  total_offers_received: number;
  rating: number;
  review_count: number;
  client_trust_score?: {
    score: number;
    label: string;
    breakdown: Record<string, number>;
  };
}
