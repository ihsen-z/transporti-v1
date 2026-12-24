import { apiClient } from "@/lib/api/client";
import type { PositionState } from "@/lib/types/position";

interface ReponsePosition {
  position: PositionState;
}

/** Le client demande où en est le transporteur (une fois par quart d'heure). */
export async function demanderPosition(jobId: number): Promise<PositionState> {
  const reponse = await apiClient.post<ReponsePosition>(
    `/api/jobs/${jobId}/position/request/`,
    {},
  );
  return reponse.position;
}

/**
 * Le transporteur partage sa position. Le serveur la réduit à une région et
 * une distance arrondie avant de la stocker.
 */
export async function partagerPosition(
  jobId: number,
  lat: number,
  lng: number,
): Promise<PositionState> {
  const reponse = await apiClient.post<ReponsePosition>(
    `/api/jobs/${jobId}/position/`,
    { lat, lng },
  );
  return reponse.position;
}
