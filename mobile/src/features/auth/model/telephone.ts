/**
 * Un numéro de téléphone plausible, avec ou sans espaces.
 *
 * Même règle que le serveur (backend/users/telephone.py) : 8 chiffres en
 * Tunisie, 15 au plus à l'international.
 */
export function telephoneValide(saisie: string): boolean {
  return /^\+?[0-9]{8,15}$/.test(saisie.replace(/[\s.\-()]/g, ''));
}
