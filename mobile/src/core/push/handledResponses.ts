// Mémoire de la dernière réponse à une notification déjà suivie d'une
// navigation.
//
// `getLastNotificationResponseAsync` rend la MÊME réponse tant qu'aucune autre
// n'arrive. Le hook la relit à chaque changement de rôle (et à chaque
// remontage après reconnexion) : sans cette mémoire, un seul appui ouvrait
// deux fois le même écran.
//
// Variable de module, et non `useRef` : elle doit survivre au démontage du
// hook lors d'une déconnexion.
let derniereTraitee: string | null = null;

export function marquerTraitee(identifiant: string): void {
  derniereTraitee = identifiant;
}

export function dejaTraitee(identifiant: string): boolean {
  return derniereTraitee === identifiant;
}

/** Pour les tests uniquement. */
export function oublierReponses(): void {
  derniereTraitee = null;
}
