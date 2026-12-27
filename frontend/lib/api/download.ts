// Téléchargement d'un fichier protégé (exports CSV de l'administration).
//
// Le jeton part dans l'en-tête Authorization, jamais dans l'URL : une URL finit
// dans les journaux du serveur et l'historique du navigateur, le jeton avec.
// Comme le client d'API, on rafraîchit le jeton une fois sur un 401.

import { config } from "@/lib/config";
import { ApiError } from "@/lib/api/client";
import { getAccessToken, refreshAccessToken } from "@/lib/api/tokenManager";

/** Propose au navigateur d'enregistrer `blob` sous le nom `filename`. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function fetchWithToken(url: string, token: string | null): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { headers });
}

/**
 * Télécharge `path` (chemin d'API, ex. "/api/admin/users/export/") et
 * l'enregistre sous `filename`. Lève une ApiError si le serveur refuse.
 */
export async function downloadFile(
  path: string,
  filename: string,
): Promise<void> {
  const url = `${config.API_BASE_URL}${path}`;
  let response = await fetchWithToken(url, getAccessToken());

  // Jeton expiré : un seul nouvel essai avec un jeton rafraîchi.
  if (response.status === 401) {
    const newTokens = await refreshAccessToken();
    if (newTokens) response = await fetchWithToken(url, newTokens.access);
  }

  if (!response.ok) {
    throw new ApiError(response.status, response.statusText);
  }
  saveBlob(await response.blob(), filename);
}
