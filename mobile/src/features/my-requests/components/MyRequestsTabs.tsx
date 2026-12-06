import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Pill } from '@/shared/ui/Pill';
import { spacing } from '@/shared/theme';
import {
  ONGLETS_DEMANDES,
  type OngletDemande,
} from '../model/onglets';

interface Props {
  actif: OngletDemande;
  compteurs: Record<OngletDemande, number>;
  onSelect: (onglet: OngletDemande) => void;
}

/**
 * Onglets de « Mes demandes », ordonnés par qui doit agir (C2.1).
 *
 * Les onglets passent à la ligne au lieu de défiler. Recette du 05/12 : en
 * défilement horizontal, « Terminées » tombait hors de l'écran, à droite —
 * la cliente ne voyait pas qu'une course livrée l'y attendait. Tronquer les
 * libellés n'est pas une option : ils distinguent « en négociation » de
 * « à payer », ce que l'écran doit rendre lisible d'un coup d'œil.
 */
export function MyRequestsTabs({ actif, compteurs, onSelect }: Props) {
  const { t } = useTranslation();

  return (
    <View style={styles.barre} accessibilityRole="tablist">
      {ONGLETS_DEMANDES.map((onglet) => {
        const compteur = compteurs[onglet];
        return (
          <Pill
            key={onglet}
            testID={`mes-demandes-onglet-${onglet}`}
            label={`${t(`my_requests.tabs.${onglet}`)}${compteur > 0 ? ` · ${compteur}` : ''}`}
            selected={onglet === actif}
            onPress={() => onSelect(onglet)}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  barre: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
});
