import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, fontSize } from '@/shared/theme';
import { EmptyState } from '@/shared/ui/EmptyState';
import { LoadError, loadFailed } from '@/shared/ui/LoadError';
import type { MissionDto } from '../api/dto';
import { useMyMissions } from '../api/useMyMissions';
import { MissionCard } from './MissionCard';
import { Txt } from '@/shared/ui/Txt';

// Liste des missions actives du transporteur. Rendue via .map (et non FlatList)
// car imbriquée dans le ScrollView de l'Accueil.
export function MissionsList() {
  const { t } = useTranslation();
  const missions = useMyMissions();
  const data = missions.data ?? [];

  return (
    <View style={styles.wrap}>
      <Txt style={styles.title}>{t('missions.title')}</Txt>

      {missions.isLoading ? (
        <ActivityIndicator color={colors.brand[500]} />
      ) : loadFailed(missions) ? (
        <LoadError testID="missions-load-error" onRetry={() => void missions.refetch()} />
      ) : data.length === 0 ? (
        <EmptyState icon="package" title={t('missions.empty')} />
      ) : (
        data.map((m: MissionDto) => <MissionCard key={m.id} mission={m} />)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  title: { fontSize: fontSize.lg, fontWeight: '800', color: colors.brand[600] },
  empty: { fontSize: fontSize.md, color: colors.neutral[500] },
});
