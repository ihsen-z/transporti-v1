import { useContext, useEffect, useState } from 'react';
import { Keyboard, Platform, type KeyboardEvent } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

/**
 * Hauteur du clavier logiciel, 0 quand il est fermé.
 *
 * Pourquoi un hook plutôt que `KeyboardAvoidingView` : dans une `Modal`
 * transparente sous Android 16 (bord à bord imposé), la fenêtre n'est plus
 * redimensionnée à l'ouverture du clavier. Recette du 16/11 : dans la feuille
 * « Envoyer une demande », le champ « Votre prix proposé » restait caché sous
 * le clavier. La feuille lit donc cette hauteur et se décale elle-même.
 *
 * iOS annonce le clavier AVANT son animation (`Will`), Android seulement
 * après (`Did`) : on écoute l'événement disponible sur chaque plateforme.
 *
 * Sur Android, la hauteur annoncée ne compte pas la barre de gestes, que le
 * clavier recouvre pourtant : mesuré le 09/12, le bas d'une feuille passait de
 * 24 dp sous le clavier. On l'ajoute ici, pour tous les appelants.
 */
export function useKeyboardHeight(): number {
  const [hauteur, setHauteur] = useState(0);
  // Le contexte, et non `useSafeAreaInsets` : ce dernier lève une erreur hors
  // d'un fournisseur, alors qu'ici « pas de barre de gestes » se lit 0.
  const barreDeGestes = useContext(SafeAreaInsetsContext)?.bottom ?? 0;

  useEffect(() => {
    const ouverture = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const fermeture = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const surOuverture = (e: KeyboardEvent) => setHauteur(e.endCoordinates.height);
    const surFermeture = () => setHauteur(0);

    const a = Keyboard.addListener(ouverture, surOuverture);
    const b = Keyboard.addListener(fermeture, surFermeture);
    return () => {
      a.remove();
      b.remove();
    };
  }, []);

  if (hauteur === 0) return 0;
  return Platform.OS === 'android' ? hauteur + barreDeGestes : hauteur;
}
