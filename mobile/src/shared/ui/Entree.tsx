import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import { motion } from '@/shared/theme';
import { useReducedMotion } from './useReducedMotion';

interface Props {
  children: ReactNode;
  /** Rang dans une liste : décale l'arrivée de 40 ms par carte. */
  index?: number;
  style?: StyleProp<ViewStyle>;
}

// Seules les six premières cartes arrivent en cascade. Les suivantes sont
// montées plus tard, quand on fait défiler la liste : un délai les ferait
// apparaître en retard sous le doigt, elles entrent donc sans attendre.
const RANG_MAX = 5;
// Courbe « sortie d'expo » de la charte : départ vif, arrivée douce.
const COURBE = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * Entrée d'une carte ou d'une ligne de liste : fondu + montée de 8 px,
 * 180 ms. C'est l'équivalent mobile de `.animate-fade-in-up` / `.stagger`.
 *
 * Si la personne a demandé moins d'animations, le contenu s'affiche
 * directement dans son état final.
 */
export function Entree({ children, index = 0, style }: Props): ReactElement {
  const reduit = useReducedMotion();
  const progression = useRef(new Animated.Value(reduit ? 1 : 0)).current;

  useEffect(() => {
    if (reduit) {
      progression.setValue(1);
      return;
    }
    const animation = Animated.timing(progression, {
      toValue: 1,
      duration: motion.listItem,
      delay: index > RANG_MAX ? 0 : index * motion.listStagger,
      easing: COURBE,
      useNativeDriver: true, // opacité et translation seulement
    });
    animation.start();
    return () => animation.stop();
    // L'entrée ne joue qu'au montage : un changement de rang ne la relance pas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduit]);

  const translateY = progression.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });

  return (
    <Animated.View style={[style, { opacity: progression, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}
