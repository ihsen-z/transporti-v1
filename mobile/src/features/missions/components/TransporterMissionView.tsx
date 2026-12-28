import { libelleTrajet } from '@/features/trips/data/governorates';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Txt } from '@/shared/ui/Txt';
import { Card } from '@/shared/ui/Card';
import { Badge } from '@/shared/ui/Badge';
import { PhoneLink } from '@/shared/ui/PhoneLink';
import { statusVariant } from '@/shared/ui/statusVariant';
import { SkeletonList } from '@/shared/ui/SkeletonList';
import { RouteUnavailable } from '@/shared/ui/RouteUnavailable';
import { LoadError, loadFailed, routeMissing } from '@/shared/ui/LoadError';
import { colors, spacing, fontSize } from '@/shared/theme';
import { useJobDetail } from '@/features/tracking/api/useJobDetail';
import { useJobRequests } from '@/features/requests/api/useJobRequests';
import { useMyMissions } from '../api/useMyMissions';
import { MissionCard } from './MissionCard';
import { TransporterPositionCard } from '@/features/position/components/TransporterPositionCard';
import { MissionTimeline } from '@/features/tracking/components/MissionTimeline';
import { RequestGoodsSummary } from '@/features/requests/components/RequestGoodsSummary';
import type { TripRequestDto } from '@/features/requests/api/dto';

interface Props {
  jobId: number;
}

/**
 * Lot 7.1 — l'écran de mission du transporteur (E-12, story T-13).
 *
 * Tout tenait dans `MissionCard`, sur l'Accueil : le transporteur n'avait ni
 * jalons, ni fil d'événements, ni détail de marchandise, ni historique
 * consultable — alors que la cliente disposait de tout cela sur `mission/[id]`.
 *
 * Aucun travail serveur : `GET jobs/<id>/` répond déjà au transporteur (il a
 * une offre acceptée sur ce job) et sert `events`. La marchandise vient de
 * `jobs/<id>/requests/`, réservé au propriétaire du trajet : `my_trip_request`
 * ne conviendrait pas, il rend `null` pour le propriétaire par construction —
 * c'est la demande DU CLIENT.
 *
 * Recette du 05/12 : le transporteur ouvrait sa mission et n'y trouvait AUCUN
 * bouton — démarrer et livrer n'existaient que sur la carte de l'accueil. Le
 * détail affiche donc désormais cette MÊME `MissionCard` (mêmes hooks, mêmes
 * mutations) tant que la mission est active : une seule source pour chaque
 * action, comme avant, mais accessible là où on la cherche.
 *
 * L'argent n'y figure pas non plus, et c'est délibéré : le détail sert le prix
 * client et le taux de commission, mais PAS le net. Le calculer ici violerait
 * la règle « le montant vient du serveur, jamais d'un recalcul local ». Le net
 * est déjà servi tout fait sur la carte d'accueil et dans Gains.
 */
export function TransporterMissionView({ jobId }: Props) {
  const { t } = useTranslation();
  const job = useJobDetail(jobId);
  const demandes = useJobRequests(jobId);
  // Les missions actives portent le net et l'etat d'action (DTO de la carte).
  const actives = useMyMissions();

  if (routeMissing(job)) return <RouteUnavailable />;
  if (loadFailed(job)) {
    return <LoadError testID="mission-load-error" onRetry={() => void job.refetch()} />;
  }
  if (job.isLoading || !job.data) return <SkeletonList />;

  const d = job.data;
  // La demande retenue porte la marchandise. On ne prend que celle qui est
  // ACCEPTED : les autres ont ete refusees ou attendent encore.
  const acceptee =
    (demandes.data ?? []).find((r: TripRequestDto) => r.status === 'ACCEPTED') ?? null;

  const active = (actives.data ?? []).find((m) => m.id === jobId) ?? null;

  return (
    <View style={s.contenu}>
      {/* Étapes et partage de position : seulement pendant le trajet. Placées
          AVANT la carte de livraison : on arrive et on charge avant de livrer,
          et le transporteur ne doit pas faire défiler le formulaire de
          livraison pour trouver l'étape en cours. */}
      {d.status === 'IN_PROGRESS' && d.position ? (
        <TransporterPositionCard
          jobId={jobId}
          position={d.position}
          events={d.events}
          pickupGovernorate={d.pickup_governorate}
          dropoffGovernorate={d.dropoff_governorate}
        />
      ) : null}
      {active ? <MissionCard mission={active} dansLeDetail /> : null}
      <Card>
        <View style={s.enTete}>
          <Txt style={s.corridor} numberOfLines={2}>
            {libelleTrajet(d.pickup_governorate, d.dropoff_governorate)}
          </Txt>
          <Badge label={t(`missions.status.${d.status}`)} variant={statusVariant(d.status)} />
        </View>
        {/* Le nom du client vient de la demande acceptee, PAS de `owner` :
            sur un trajet retour, le proprietaire du job est le transporteur
            lui-meme. */}
        {acceptee ? (
          <Txt style={s.client}>
            {t('missions.detail.client', { nom: acceptee.client_name })}
          </Txt>
        ) : null}
        {d.client_contact ? (
          <PhoneLink
            testID="mission-call-client"
            name={d.client_contact.name}
            phone={d.client_contact.phone}
          />
        ) : null}
        {d.description ? <Txt style={s.description}>{d.description}</Txt> : null}
      </Card>

      {acceptee ? (
        <Card>
          <Txt style={s.section}>{t('missions.detail.goods')}</Txt>
          <RequestGoodsSummary request={acceptee} />
          {acceptee.description ? (
            <Txt style={s.description}>{acceptee.description}</Txt>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <Txt style={s.section}>{t('missions.detail.timeline')}</Txt>
        <MissionTimeline events={d.events} />
      </Card>
    </View>
  );
}

const s = StyleSheet.create({
  contenu: { gap: spacing.md },
  enTete: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  corridor: { flex: 1, fontSize: fontSize.lg, fontWeight: '800', color: colors.neutral[900] },
  client: { fontSize: fontSize.md, color: colors.neutral[500], marginTop: spacing.xs },
  description: { fontSize: fontSize.md, color: colors.neutral[700], marginTop: spacing.sm },
  section: {
    fontSize: fontSize.md,
    fontWeight: '800',
    color: colors.brand[600],
    marginBottom: spacing.sm,
  },
});
