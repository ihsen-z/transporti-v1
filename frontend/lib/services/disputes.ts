/**
 * Litiges — lot 4.2.
 *
 * L'écran `/litiges` portait ses trois appels en ligne, et deux d'entre eux
 * étaient typés `any` : le `?? []` sur une réponse de forme inconnue masquait
 * aussi bien une page vide qu'un contrat rompu.
 *
 * Ici, les formes sont déclarées et la normalisation « tableau ou page
 * paginée » se fait à UN seul endroit, au lieu d'être recopiée à chaque appel.
 */
import { apiClient } from "@/lib/api/client";
import type { PaginatedResponse } from "./types";

export interface Dispute {
  id: number;
  job: number;
  reason: string;
  description: string;
  status: string;
  resolution_notes: string | null;
  opened_by_name: string;
  job_summary: {
    id: number;
    type: string;
    status: string;
    pickup?: string;
    dropoff?: string;
    /** Nature du job — construit son URL canonique sans le recharger. */
    is_return_trip?: boolean;
  };
  created_at: string;
  updated_at: string;
}

/** Transport tel qu'affiché dans le sélecteur d'ouverture d'un litige. */
export interface TransportEligible {
  id: number;
  job_type: string;
  status: string;
  pickup_address: string;
  dropoff_address: string;
  pickup_governorate?: string;
  dropoff_governorate?: string;
  created_at: string;
}

/** Déplie une réponse paginée ou un tableau nu. */
function liste<T>(reponse: PaginatedResponse<T> | T[]): T[] {
  return Array.isArray(reponse) ? reponse : (reponse.results ?? []);
}

export async function getMyDisputes(): Promise<Dispute[]> {
  return liste(
    await apiClient.get<PaginatedResponse<Dispute> | Dispute[]>(
      "/api/disputes/my/",
    ),
  );
}

/**
 * Les transports sur lesquels l'utilisateur peut ouvrir un litige, des deux
 * canaux. La règle vit côté serveur : calculée ici, elle oubliait le client
 * d'un trajet retour, qui n'est pas propriétaire de l'annonce.
 */
export function getDisputableJobs(): Promise<TransportEligible[]> {
  return apiClient.get<TransportEligible[]>("/api/disputes/eligible-jobs/");
}

export function createDispute(
  jobId: number,
  reason: string,
  description: string,
): Promise<unknown> {
  return apiClient.post("/api/disputes/", {
    // Le backend attend `job_id`, pas `job` : le nom du champ a deja cause un
    // 400 silencieux.
    job_id: jobId,
    reason,
    description,
  });
}
