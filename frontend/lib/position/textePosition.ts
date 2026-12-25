import { interpolate } from "@/lib/i18n/interpolate";
import type { LastPosition, PositionState } from "@/lib/types/position";

// Ce que la carte de position écrit ou calcule, sans composant. Mêmes règles
// que mobile/src/features/position/model/textePosition.ts.

/** Les phrases dont ces fonctions ont besoin (section `position` des textes). */
export interface TextesPosition {
  freshNow: string;
  freshMin: string;
  freshHour: string;
  farDropoff: string;
  nearDropoff: string;
  farPickup: string;
  nearPickup: string;
}

const MINUTE_MS = 60_000;
export const POSITION_ANCIENNE_MIN = 45;

export function ageEnMinutes(iso: string, maintenant: number): number {
  return Math.max(
    0,
    Math.floor((maintenant - new Date(iso).getTime()) / MINUTE_MS),
  );
}

export function estAncienne(iso: string, maintenant: number): boolean {
  return ageEnMinutes(iso, maintenant) >= POSITION_ANCIENNE_MIN;
}

/** « à l'instant », « il y a 12 min », « il y a 2 h ». */
export function texteFraicheur(
  iso: string,
  maintenant: number,
  t: TextesPosition,
): string {
  const minutes = ageEnMinutes(iso, maintenant);
  if (minutes < 1) return t.freshNow;
  if (minutes < 60) return interpolate(t.freshMin, { n: minutes });
  return interpolate(t.freshHour, { n: Math.floor(minutes / 60) });
}

/** « environ 45 km de l'arrivée », « moins de 5 km du point de chargement ». */
export function texteDistance(
  position: LastPosition,
  t: TextesPosition,
): string {
  if (position.remaining_km === null) return "";
  const versChargement = position.leg === "TO_PICKUP";
  if (position.remaining_km === 0)
    return versChargement ? t.nearPickup : t.nearDropoff;
  return interpolate(versChargement ? t.farPickup : t.farDropoff, {
    km: position.remaining_km,
  });
}

/** Place du camion sur le trajet, de 0 (départ) à 1 (arrivée). */
export function fractionDuTrajet(position: LastPosition | null): number {
  if (
    !position ||
    position.leg === "TO_PICKUP" ||
    position.progress_pct === null
  )
    return 0;
  return Math.min(1, Math.max(0, position.progress_pct / 100));
}

/** Minutes à attendre avant de pouvoir redemander, ou 0 si c'est possible. */
export function minutesAvantNouvelleDemande(
  etat: PositionState,
  maintenant: number,
): number {
  if (!etat.next_request_at) return 0;
  const reste = new Date(etat.next_request_at).getTime() - maintenant;
  return reste <= 0 ? 0 : Math.ceil(reste / MINUTE_MS);
}
