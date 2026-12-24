import { useEffect, useState } from 'react';

/**
 * L'heure courante, rafraîchie chaque minute.
 *
 * « il y a 12 min » doit devenir « il y a 13 min » sans que le serveur
 * réponde : c'est du texte qui se met à jour, pas une animation.
 *
 * `declencheur` : la donnée affichée ; quand elle change, l'heure est relue.
 */
export function useMaintenant(declencheur?: unknown, intervalleMs: number = 60_000): number {
  const [maintenant, setMaintenant] = useState<number>(() => Date.now());

  // Une position ou une demande vient d'arriver (`declencheur` a changé) :
  // l'heure se remet à jour avec elle, sinon un délai s'afficherait avec une
  // minute de trop.
  useEffect(() => setMaintenant(Date.now()), [declencheur]);

  useEffect(() => {
    const minuterie = setInterval(() => setMaintenant(Date.now()), intervalleMs);
    return () => clearInterval(minuterie);
  }, [intervalleMs]);

  return maintenant;
}
