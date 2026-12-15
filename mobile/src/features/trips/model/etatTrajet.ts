import type { ReturnTripDto } from '../api/dto';

// L'état d'un trajet retour dans l'inventaire du transporteur. Mêmes règles que
// `frontend/lib/services/returnTrips.ts` : un même trajet doit se lire pareil
// sur le site et dans l'application.

/**
 * Un trajet n'est modifiable que tant qu'il est publié : le serveur refuse la
 * prolongation et le retrait dans tout autre statut.
 */
export function isEditable(trajet: ReturnTripDto): boolean {
  return trajet.status === 'PUBLISHED';
}

/** Les trajets publiés en tête ; l'ordre du serveur est gardé dans chaque groupe. */
export function publiesDabord(liste: ReturnTripDto[]): ReturnTripDto[] {
  return [
    ...liste.filter(isEditable),
    ...liste.filter((trajet) => !isEditable(trajet)),
  ];
}

/** Un trajet dont la date est passée n'est plus visible dans la recherche. */
export function isExpired(trajet: ReturnTripDto, maintenant = new Date()): boolean {
  return new Date(trajet.scheduled_time).getTime() < maintenant.getTime();
}

/**
 * Jours de calendrier avant le départ : 0 = aujourd'hui, 1 = demain. On compare
 * des JOURS et non des durées : 10 h d'écart peuvent déjà vouloir dire demain.
 */
export function daysUntilExpiry(trajet: ReturnTripDto, maintenant = new Date()): number {
  const minuit = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const ecart = minuit(new Date(trajet.scheduled_time)) - minuit(maintenant);
  return Math.round(ecart / (24 * 60 * 60 * 1000));
}

export interface EtatTrajet {
  cle: string;
  /** Nombre de jours, quand le texte en a besoin (pluriel). */
  count?: number;
  ton: 'normal' | 'urgent' | 'expire';
}

/**
 * Ce qu'on annonce sur la ligne. Le STATUT passe avant la date : un trajet
 * annulé ou réservé n'« expire » pas.
 */
export function etatTrajet(trajet: ReturnTripDto, maintenant = new Date()): EtatTrajet {
  if (trajet.status !== 'PUBLISHED') {
    return { cle: `trips.inventory.status.${trajet.status}`, ton: 'normal' };
  }
  if (isExpired(trajet, maintenant)) {
    return { cle: 'trips.inventory.expired', ton: 'expire' };
  }
  const jours = daysUntilExpiry(trajet, maintenant);
  if (jours <= 0) return { cle: 'trips.inventory.expires_today', ton: 'urgent' };
  if (jours === 1) return { cle: 'trips.inventory.expires_tomorrow', ton: 'urgent' };
  return {
    cle: 'trips.inventory.expires_in',
    count: jours,
    ton: jours <= 3 ? 'urgent' : 'normal',
  };
}
