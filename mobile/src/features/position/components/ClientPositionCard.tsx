import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Txt } from '@/shared/ui/Txt';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { InfoBanner } from '@/shared/ui/InfoBanner';
import { showToast } from '@/shared/ui/toastStore';
import { nomVille } from '@/features/trips/data/governorates';
import { colors, fontSize, spacing } from '@/shared/theme';
import type { PositionStateDto } from '../api/dto';
import { useRequestPosition } from '../api/useRequestPosition';
import { fractionDuTrajet, minutesAvantNouvelleDemande } from '../model/textePosition';
import { useMaintenant } from '../model/useMaintenant';
import { RouteProgress } from './RouteProgress';
import { PositionSummary } from './PositionSummary';

interface Props {
  jobId: number;
  position: PositionStateDto;
  pickupGovernorate: string;
  dropoffGovernorate: string;
}

/**
 * Côté CLIENT : où en est le transporteur, et un bouton pour le lui demander.
 *
 * Le client ne voit jamais un point sur une carte : une région, une distance
 * arrondie et l'heure du relevé. C'est dit en toutes lettres sous la carte,
 * pour qu'il ne prenne pas ce flou pour une panne.
 */
export function ClientPositionCard({ jobId, position, pickupGovernorate, dropoffGovernorate }: Props) {
  const { t } = useTranslation();
  const maintenant = useMaintenant(position);
  const demande = useRequestPosition(jobId);

  const attente = minutesAvantNouvelleDemande(position, maintenant);
  const fraction = fractionDuTrajet(position.last);

  const onDemander = () => {
    demande.mutate(undefined, {
      onSuccess: () => showToast(t('position.request_sent_toast')),
      onError: (e) => showToast(t(`position.request_errors.${e.kind}`)),
    });
  };

  // Un seul bouton, trois états : demander, demandé, patienter.
  const libelle = position.request_pending
    ? t('position.request_pending_cta')
    : attente > 0
      ? t('position.request_wait_cta', { n: attente })
      : t('position.request_cta');

  return (
    <Card testID="position-client-card" style={styles.carte}>
      <Txt style={styles.titre}>{t('position.client_title')}</Txt>
      <RouteProgress
        testID="position-client-route"
        fraction={fraction}
        fromLabel={nomVille(pickupGovernorate)}
        toLabel={nomVille(dropoffGovernorate)}
        accessibilityLabel={t('position.route_a11y', { n: Math.round(fraction * 100) })}
      />
      {/* Demande en cours sans position : le bandeau dit déjà où on en est. */}
      {position.last || !position.request_pending ? (
        <PositionSummary
          testID="position-client-summary"
          position={position.last}
          maintenant={maintenant}
          emptyText={t('position.client_empty')}
        />
      ) : null}
      {position.request_pending ? (
        <InfoBanner testID="position-client-pending">{t('position.request_pending_hint')}</InfoBanner>
      ) : null}
      {/* Bleu, pas orange : l'action principale de l'écran est ailleurs
          (payer, confirmer la réception). */}
      <Button
        testID="position-client-request"
        label={libelle}
        onPress={onDemander}
        variant="primary"
        loading={demande.isPending}
        disabled={position.request_pending || attente > 0}
      />
      <Txt style={styles.confidentialite}>{t('position.privacy_client')}</Txt>
    </Card>
  );
}

const styles = StyleSheet.create({
  carte: { gap: spacing.md },
  titre: { fontSize: fontSize.md, fontWeight: '800', color: colors.neutral[900] },
  confidentialite: { fontSize: fontSize.sm, color: colors.neutral[500] },
});
