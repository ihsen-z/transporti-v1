import type { VehiculeProfil } from "@/hooks/useVehiclePrefill";
import type { useToast } from "@/components/ui/Toast";
import {
  ApiError,
  getApiErrorCode,
  getApiErrorReason,
  isKycRequired,
} from "@/lib/api/client";

/**
 * Capacité structurée envoyée au backend (B-2) : la part choisie appliquée à la
 * capacité du véhicule. Reste `null` quand le profil ne porte pas la donnée —
 * on n'invente jamais un chiffre, et le volume n'est jamais déduit du poids.
 */
export function capaciteStructuree(
  part: "tout" | "moitie" | null,
  vehicule: VehiculeProfil,
): { kg: number | null; m3: number | null } {
  if (part === null) return { kg: null, m3: null };
  const facteur = part === "tout" ? 1 : 0.5;
  return {
    kg:
      vehicule.capaciteKg !== null
        ? Math.round(vehicule.capaciteKg * facteur * 10) / 10
        : null,
    m3:
      vehicule.capaciteM3 !== null
        ? Math.round(vehicule.capaciteM3 * facteur * 100) / 100
        : null,
  };
}

/** Départ au plus tôt dans deux heures (plus souple pour un trajet retour). */
export function dateMinimale(): string {
  return new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

/** Affiche le motif d'un refus du serveur, à la publication comme à l'édition. */
export function signalerRefus(
  e: unknown,
  messageParDefaut: string,
  libelleKyc: string,
  showToast: ReturnType<typeof useToast>["showToast"],
): void {
  if (!(e instanceof ApiError) || !e.body) {
    showToast("error", messageParDefaut);
    return;
  }
  // Refus à code stable (KYC_REQUIRED, COMMISSION_DEBT_LIMIT) : le motif
  // lisible du serveur, pas la liste brute de tous les champs du corps.
  // KYC manquant : lien direct vers la page des documents.
  const msg = getApiErrorCode(e)
    ? (getApiErrorReason(e) ?? messageParDefaut)
    : typeof e.body === "object"
      ? Object.values(e.body as Record<string, string[]>)
          .flat()
          .join(", ")
      : String(e.body);
  showToast(
    "error",
    msg,
    isKycRequired(e) ? { label: libelleKyc, href: "/documents" } : undefined,
  );
}
