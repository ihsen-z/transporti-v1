// Lecture d'un montant saisi au clavier (TND, deux décimales au plus).
//
// Recette du 16/11 : « Montant invalide » s'affichait sur des prix qui avaient
// l'air justes. Le pavé numérique Android en français tape une VIRGULE comme
// séparateur décimal, et Gboard laisse parfois une espace en fin de saisie ;
// l'ancienne expression régulière refusait les deux. On normalise donc avant
// de valider, au même endroit pour tous les formulaires.

const MONTANT = /^\d+(\.\d{1,2})?$/;

/** Texte nettoyé : espaces retirées, virgule décimale changée en point. */
export function normalizeAmount(saisie: string): string {
  return saisie.replace(/\s+/g, '').replace(',', '.');
}

/**
 * Montant en nombre, ou `null` si la saisie n'en est pas un (vide, lettres,
 * plus de deux décimales, nombre négatif).
 */
export function parseAmount(saisie: string): number | null {
  const propre = normalizeAmount(saisie);
  if (!MONTANT.test(propre)) return null;
  return Number(propre);
}

/** Vrai si la saisie est un montant lisible. */
export function isAmount(saisie: string): boolean {
  return parseAmount(saisie) !== null;
}
