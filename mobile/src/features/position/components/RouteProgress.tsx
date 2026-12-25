import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, I18nManager, StyleSheet, View } from 'react-native';
import { Txt } from '@/shared/ui/Txt';
import { Icon } from '@/shared/ui/icons/Icon';
import { useReducedMotion } from '@/shared/ui/useReducedMotion';
import { colors, fontSize, motion, spacing } from '@/shared/theme';

interface Props {
  /** Place du camion, de 0 (départ) à 1 (arrivée). */
  fraction: number;
  fromLabel: string;
  toLabel: string;
  /** Phrase lue par le lecteur d'écran à la place du dessin. */
  accessibilityLabel: string;
  testID?: string;
}

const MARQUEUR = 36; // pastille du camion
const RAIL = 6; // épaisseur du trait
// Départ et arrêt en douceur : c'est un véhicule, pas une fenêtre.
const COURBE = Easing.bezier(0.45, 0, 0.2, 1);

/**
 * Le trajet en une ligne : un rail, sa partie parcourue, un camion.
 *
 * Le camion ne bouge que lorsqu'une nouvelle position arrive, une seule fois,
 * jusqu'à sa nouvelle place. Aucune boucle : entre deux positions, l'écran est
 * immobile, parce qu'on ne sait rien de plus.
 *
 * Seuls `transform` et `opacity` sont animés (charte §7). En arabe, le trajet
 * se lit de droite à gauche : le sens du déplacement s'inverse.
 */
export function RouteProgress({ fraction, fromLabel, toLabel, accessibilityLabel, testID }: Props) {
  const reduit = useReducedMotion();
  const [largeur, setLargeur] = useState(0);
  const avancement = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduit) {
      avancement.setValue(fraction);
      return;
    }
    const animation = Animated.timing(avancement, {
      toValue: fraction,
      duration: motion.trajet,
      easing: COURBE,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [fraction, reduit, avancement]);

  // Une translation ne s'inverse pas toute seule en droite-à-gauche.
  const sens = I18nManager.isRTL ? -1 : 1;
  const course = Math.max(0, largeur - MARQUEUR);
  const camionX = avancement.interpolate({
    inputRange: [0, 1],
    outputRange: [0, sens * course],
  });
  // Le rail parcouru est un rail plein, glissé hors du cadre puis ramené.
  const parcouruX = avancement.interpolate({
    inputRange: [0, 1],
    outputRange: [-sens * course, 0],
  });

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
    >
      <View style={styles.piste} onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
        <View style={styles.rail}>
          {largeur > 0 ? (
            <Animated.View
              style={[styles.parcouru, { width: course, transform: [{ translateX: parcouruX }] }]}
            />
          ) : null}
        </View>
        <View style={[styles.borne, styles.borneDepart]} />
        <View style={[styles.borne, styles.borneArrivee]} />
        {largeur > 0 ? (
          <Animated.View style={[styles.marqueur, { transform: [{ translateX: camionX }] }]}>
            {/* Le camion regarde vers l'arrivée : on le retourne en arabe. */}
            <View style={{ transform: [{ scaleX: sens }] }}>
              <Icon name="truck" size={20} color={colors.neutral[0]} weight="fill" />
            </View>
          </Animated.View>
        ) : null}
      </View>
      <View style={styles.villes} importantForAccessibility="no-hide-descendants">
        <Txt style={styles.ville} numberOfLines={1}>
          {fromLabel}
        </Txt>
        <Txt style={[styles.ville, styles.villeArrivee]} numberOfLines={1}>
          {toLabel}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  piste: { height: MARQUEUR, justifyContent: 'center' },
  rail: {
    height: RAIL,
    marginHorizontal: MARQUEUR / 2,
    borderRadius: RAIL / 2,
    backgroundColor: colors.neutral[200],
    overflow: 'hidden',
  },
  parcouru: { height: RAIL, backgroundColor: colors.brand[500] },
  borne: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    backgroundColor: colors.neutral[0],
  },
  borneDepart: { start: MARQUEUR / 2 - 6, borderColor: colors.brand[500] },
  borneArrivee: { end: MARQUEUR / 2 - 6, borderColor: colors.neutral[400] },
  marqueur: {
    position: 'absolute',
    start: 0,
    width: MARQUEUR,
    height: MARQUEUR,
    borderRadius: MARQUEUR / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand[600],
    borderWidth: 2,
    borderColor: colors.neutral[0],
  },
  villes: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.xs },
  ville: { flex: 1, fontSize: fontSize.sm, color: colors.neutral[500] },
  // Côté de fin : en droite-à-gauche, React Native échange déjà left et right.
  villeArrivee: { textAlign: 'right' },
});
