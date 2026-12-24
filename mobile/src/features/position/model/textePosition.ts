import type { TFunction } from 'i18next';
import type { LastPositionDto, Milestone, PositionStateDto } from '../api/dto';

// Tout ce que les cartes de position écrivent ou calculent, sans composant :
// se teste sans monter d'écran.

const MINUTE_MS = 60_000;
// Passé ce délai, une position n'apprend plus grand-chose : on le dit, et on
// invite à la redemander.
export const POSITION_ANCIENNE_MIN = 45;

/** Âge d'une date en minutes entières, jamais négatif. */
export function ageEnMinutes(iso: string, maintenant: number): number {
  return Math.max(0, Math.floor((maintenant - new Date(iso).getTime()) / MINUTE_MS));
}

export function estAncienne(iso: string, maintenant: number): boolean {
  return ageEnMinutes(iso, maintenant) >= POSITION_ANCIENNE_MIN;
}

/** « à l'instant », « il y a 12 min », « il y a 2 h ». */
export function texteFraicheur(iso: string, maintenant: number, t: TFunction): string {
  const minutes = ageEnMinutes(iso, maintenant);
  if (minutes < 1) return t('position.fresh_now');
  if (minutes < 60) return t('position.fresh_min', { n: minutes });
  return t('position.fresh_hour', { n: Math.floor(minutes / 60) });
}

/** « environ 45 km de l'arrivée », « moins de 5 km du point de chargement ». */
export function texteDistance(position: LastPositionDto, t: TFunction): string {
  if (position.remaining_km === null) return '';
  const cible = position.leg === 'TO_PICKUP' ? 'pickup' : 'dropoff';
  if (position.remaining_km === 0) return t(`position.near_${cible}`);
  return t(`position.far_${cible}`, { km: position.remaining_km });
}

/** Place du camion sur le trajet, de 0 (départ) à 1 (arrivée). */
export function fractionDuTrajet(position: LastPositionDto | null): number {
  if (!position || position.leg === 'TO_PICKUP' || position.progress_pct === null) return 0;
  return Math.min(1, Math.max(0, position.progress_pct / 100));
}

/** Minutes à attendre avant de pouvoir redemander, ou 0 si c'est possible. */
export function minutesAvantNouvelleDemande(etat: PositionStateDto, maintenant: number): number {
  if (!etat.next_request_at) return 0;
  const reste = new Date(etat.next_request_at).getTime() - maintenant;
  return reste <= 0 ? 0 : Math.ceil(reste / MINUTE_MS);
}

/** Le jalon que le transporteur doit déclarer ensuite, ou null s'il n'en reste pas. */
export function prochainJalon(events: readonly { event: string }[]): Milestone | null {
  const faits = new Set(events.map((e) => e.event));
  if (!faits.has('ARRIVED_PICKUP')) return 'ARRIVED_PICKUP';
  if (!faits.has('LOADED')) return 'LOADED';
  return null;
}
