import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// Dernière valeur connue, partagée par tous les composants : un écran qui
// s'ouvre connaît ainsi la préférence tout de suite, sans attendre la
// promesse (sinon la première carte s'animerait avant qu'on sache).
let connu = false;
void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
  connu = v;
});

/**
 * `true` quand la personne a demandé moins d'animations dans les réglages
 * du téléphone (« Réduire les animations » sur iOS, « Supprimer les
 * animations » sur Android). Toute animation d'entrée doit le respecter.
 */
export function useReducedMotion(): boolean {
  const [reduit, setReduit] = useState<boolean>(connu);

  useEffect(() => {
    const abonnement = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (v: boolean) => {
        connu = v;
        setReduit(v);
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      connu = v;
      setReduit(v);
    });
    return () => abonnement.remove();
  }, []);

  return reduit;
}
