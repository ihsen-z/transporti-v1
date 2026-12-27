import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Txt } from '@/shared/ui/Txt';
import { useConnectionIssue, useWakeState } from '@/core/api/useConnectionIssue';
import { colors, spacing, fontSize } from '@/shared/theme';

// Pendant le réveil du serveur (jusqu'à une minute), les écrans restent sur
// leurs squelettes : les lectures reprennent seules. Ce bandeau dit pourquoi
// c'est long. Jumeau du bandeau « Hors ligne », aux couleurs d'information de
// la charte (celles d'InfoBanner) : ce n'est pas une panne.
export function ServerWakeBanner() {
  const { t } = useTranslation();
  const wake = useWakeState();
  const issue = useConnectionIssue();

  // `slow` : un serveur déjà éveillé répond en moins de cinq secondes, on ne
  // fait pas clignoter un bandeau pour lui. Hors réseau, l'autre bandeau parle.
  if (issue !== 'waking' || !wake.slow) return null;

  return (
    <SafeAreaView testID="server-wake-banner" edges={['top']} style={styles.safe}>
      <Txt style={styles.text}>{t('common.server_waking')}</Txt>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.info.bg },
  text: {
    textAlign: 'center',
    color: colors.info.ink,
    fontSize: fontSize.sm,
    fontWeight: '700',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
});
