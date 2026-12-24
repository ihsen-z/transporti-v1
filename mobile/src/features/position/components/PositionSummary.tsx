import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Txt } from '@/shared/ui/Txt';
import { Icon } from '@/shared/ui/icons/Icon';
import { Entree } from '@/shared/ui/Entree';
import { nomVille } from '@/features/trips/data/governorates';
import { colors, fontSize, spacing } from '@/shared/theme';
import type { LastPositionDto } from '../api/dto';
import { estAncienne, texteDistance, texteFraicheur } from '../model/textePosition';

interface Props {
  position: LastPositionDto | null;
  maintenant: number;
  /** Phrase affichée tant qu'aucune position n'a été partagée. */
  emptyText: string;
  testID?: string;
}

/**
 * La dernière position, en clair : « Région de Sousse », la distance qui
 * reste et l'âge du relevé.
 *
 * `key` sur la date du relevé : une nouvelle position remonte le bloc, donc
 * rejoue son entrée (fondu + 8 px). C'est ce qui signale « ça vient de
 * changer » sans rien faire clignoter.
 */
export function PositionSummary({ position, maintenant, emptyText, testID }: Props) {
  const { t } = useTranslation();

  if (!position) {
    return (
      <Txt testID={testID} style={styles.vide}>
        {emptyText}
      </Txt>
    );
  }

  const distance = texteDistance(position, t);
  const fraicheur = texteFraicheur(position.created_at, maintenant, t);
  const ancienne = estAncienne(position.created_at, maintenant);

  return (
    <Entree key={position.created_at}>
      <View testID={testID} style={styles.ligne}>
        <Icon name="map-pin" size={22} color={colors.brand[600]} />
        <View style={styles.textes}>
          <Txt style={styles.region} numberOfLines={1}>
            {t('position.region', { region: nomVille(position.region) })}
          </Txt>
          <Txt style={styles.detail}>{distance ? `${distance} · ${fraicheur}` : fraicheur}</Txt>
          {ancienne ? <Txt style={styles.ancienne}>{t('position.stale')}</Txt> : null}
        </View>
      </View>
    </Entree>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  textes: { flex: 1, gap: 2 },
  region: { fontSize: fontSize.lg, fontWeight: '800', color: colors.neutral[900] },
  detail: { fontSize: fontSize.base, color: colors.neutral[700] },
  ancienne: { fontSize: fontSize.sm, color: colors.neutral[500] },
  vide: { fontSize: fontSize.md, color: colors.neutral[500] },
});
