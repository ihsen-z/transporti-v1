import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Txt } from '@/shared/ui/Txt';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { InfoBanner } from '@/shared/ui/InfoBanner';
import { showToast } from '@/shared/ui/toastStore';
import { nomVille } from '@/features/trips/data/governorates';
import { colors, fontSize, spacing } from '@/shared/theme';
import type { JobEventDto } from '@/features/tracking/api/dto';
import type { PositionStateDto } from '../api/dto';
import { useLogMilestone } from '../api/useLogMilestone';
import { useSharePosition } from '../api/useSharePosition';
import { fractionDuTrajet, prochainJalon } from '../model/textePosition';
import { useMaintenant } from '../model/useMaintenant';
import { RouteProgress } from './RouteProgress';
import { PositionSummary } from './PositionSummary';

interface Props {
  jobId: number;
  position: PositionStateDto;
  events: JobEventDto[];
  pickupGovernorate: string;
  dropoffGovernorate: string;
}

/**
 * Côté TRANSPORTEUR : déclarer l'étape suivante et partager sa position.
 *
 * Deux gestes, jamais automatiques : rien ne part du téléphone sans un appui.
 * La carte dit aussi ce que le client verra, pour que le partage ne fasse pas
 * peur : une région et une distance arrondie, pas un point.
 */
export function TransporterPositionCard({
  jobId,
  position,
  events,
  pickupGovernorate,
  dropoffGovernorate,
}: Props) {
  const { t } = useTranslation();
  const maintenant = useMaintenant(position);
  const partage = useSharePosition(jobId);
  const jalon = useLogMilestone(jobId);

  const suivant = prochainJalon(events);
  const fraction = fractionDuTrajet(position.last);

  const onPartager = () => {
    partage.mutate(undefined, {
      onSuccess: (etat) =>
        showToast(
          etat.last
            ? t('position.shared_toast', { region: nomVille(etat.last.region) })
            : t('position.shared_toast_plain'),
        ),
      onError: (e) => showToast(t(`position.share_errors.${e.kind}`)),
    });
  };

  const onJalon = () => {
    if (!suivant) return;
    jalon.mutate(suivant, {
      onSuccess: () => showToast(t(`position.milestone_done.${suivant}`)),
      onError: (e) => showToast(t(`position.milestone_errors.${e.kind}`)),
    });
  };

  return (
    <Card testID="position-transporter-card" style={styles.carte}>
      <Txt style={styles.titre}>{t('position.transporter_title')}</Txt>
      {position.request_pending ? (
        <InfoBanner testID="position-transporter-request">{t('position.request_received')}</InfoBanner>
      ) : null}
      <RouteProgress
        testID="position-transporter-route"
        fraction={fraction}
        fromLabel={nomVille(pickupGovernorate)}
        toLabel={nomVille(dropoffGovernorate)}
        accessibilityLabel={t('position.route_a11y', { n: Math.round(fraction * 100) })}
      />
      <PositionSummary
        testID="position-transporter-summary"
        position={position.last}
        maintenant={maintenant}
        emptyText={t('position.transporter_empty')}
      />
      {suivant ? (
        <Button
          testID={`position-milestone-${suivant}`}
          label={t(`position.milestone_cta.${suivant}`)}
          onPress={onJalon}
          variant="primary"
          loading={jalon.isPending}
          disabled={partage.isPending}
        />
      ) : null}
      {/* Tant qu'une étape reste à déclarer, c'est elle qui porte le bleu
          plein ; le partage passe en contour pour ne pas lui faire concurrence. */}
      <Button
        testID="position-share"
        label={t('position.share_cta')}
        onPress={onPartager}
        variant={suivant ? 'ghost' : 'primary'}
        loading={partage.isPending}
        disabled={jalon.isPending}
      />
      <Txt style={styles.confidentialite}>{t('position.privacy_transporter')}</Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  carte: { gap: spacing.md },
  titre: { fontSize: fontSize.md, fontWeight: '800', color: colors.neutral[900] },
  confidentialite: { fontSize: fontSize.sm, color: colors.neutral[500] },
});
