import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useKeyboardHeight } from '@/shared/ui/useKeyboardHeight';

// Laisse la place du clavier sous le contenu.
//
// Sur Android 15 et plus, l'affichage bord à bord est imposé : la fenêtre
// n'est plus redimensionnée quand le clavier s'ouvre, et `KeyboardAvoidingView`
// sans `behavior` ne fait rien. Recette du 09/12 : dans la messagerie, le
// clavier recouvrait le champ de saisie ET le bouton d'envoi — on écrivait à
// l'aveugle. On réserve donc nous-mêmes la hauteur du clavier, mesurée par
// `useKeyboardHeight` (le mécanisme qui tenait déjà la feuille de demande).
//
// iOS garde `KeyboardAvoidingView`, qui y suit l'animation du clavier.
interface Props {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function AvoidKeyboard({ children, style }: Props) {
  const clavier = useKeyboardHeight();

  if (Platform.OS === 'ios') {
    return (
      <KeyboardAvoidingView behavior="padding" style={style}>
        {children}
      </KeyboardAvoidingView>
    );
  }
  return <View style={[style, { paddingBottom: clavier }]}>{children}</View>;
}
