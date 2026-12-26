import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { PanelScreen } from '@/shared/ui/PanelScreen';
import { useTranslation } from 'react-i18next';
import { Txt } from '@/shared/ui/Txt';
import { TextField } from '@/shared/ui/TextField';
import { Button } from '@/shared/ui/Button';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { LoadError, loadFailed } from '@/shared/ui/LoadError';
import { statusVariant } from '@/shared/ui/statusVariant';
import { colors, spacing, fontSize } from '@/shared/theme';
import type { DocumentDto, VehicleSubmitBody, VerificationStatus } from '../api/dto';
import { useTrustStatus } from '../api/useTrustStatus';
import { useSubmitVehicle } from '../api/useSubmitVehicle';
import { useTrustDocuments } from '../api/useTrustDocuments';
import { DocumentRow } from './DocumentRow';
import { AddDocumentSheet } from './AddDocumentSheet';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function TrustPanel({ visible, onClose }: Props) {
  const { t } = useTranslation();
  const status = useTrustStatus(visible);
  const documents = useTrustDocuments(visible);
  const submit = useSubmitVehicle();
  const [addOpen, setAddOpen] = useState(false);
  const [vtype, setVtype] = useState('');
  const [cap, setCap] = useState('');
  const [plate, setPlate] = useState('');

  // Pré-remplit le formulaire véhicule depuis le statut chargé.
  useEffect(() => {
    if (status.data) {
      setVtype(status.data.vehicle_type ?? '');
      // Le serveur renvoie « 1200.0 » : on retire le zéro décimal inutile,
      // le champ reste une saisie libre.
      setCap(String(status.data.vehicle_capacity_kg ?? '').replace(/\.0+$/, ''));
      setPlate(status.data.vehicle_plate ?? '');
    }
  }, [status.data]);

  const onSave = () => {
    const body: VehicleSubmitBody = {};
    if (vtype.trim()) body.vehicle_type = vtype.trim();
    if (cap.trim()) body.vehicle_capacity_kg = cap.trim();
    if (plate.trim()) body.vehicle_plate = plate.trim();
    submit.mutate(body);
  };

  const currentStatus: VerificationStatus =
    status.data?.verification_status ?? 'UNVERIFIED';
  const docs = documents.data ?? [];

  return (
    <PanelScreen
      visible={visible}
      title={t('trust.title')}
      onClose={onClose}
      testID="trust-panel"
      scroll={false}
      // Recette du 05/12 : rendue dans le contenu, la ligne « Statut » tombait
      // sur le fond bleu fixe en texte sombre, donc illisible. Elle vit
      // desormais DANS l'en-tete, en texte clair.
      headerChildren={
        <View style={styles.statusRow}>
          <Txt style={styles.label}>{t('trust.status_label')}</Txt>
          <Badge
            label={t(`trust.status.${currentStatus}`)}
            variant={statusVariant(currentStatus)}
          />
        </View>
      }
    >
      {status.isLoading ? (
        <ActivityIndicator style={styles.loader} color={colors.brand[500]} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {/* Véhicule — dans une carte blanche : le fond bleu de l'en-tête
              descend sous le haut du contenu (hauteur minimale du bandeau), et
              un titre bleu posé à nu y disparaissait (recette du 05/12). */}
          <Card style={styles.carte}>
            <Txt style={styles.section}>{t('trust.vehicle_title')}</Txt>
            <TextField
              testID="trust-vehicle_type"
              label={t('trust.vehicle_type')}
              placeholder={t('trust.vehicle_type_ph')}
              value={vtype}
              onChangeText={setVtype}
              autoCapitalize="sentences"
            />
            <TextField
              testID="trust-vehicle_capacity"
              label={t('trust.vehicle_capacity')}
              placeholder={t('trust.vehicle_capacity_ph')}
              value={cap}
              onChangeText={setCap}
              keyboardType="numeric"
            />
            <TextField
              testID="trust-vehicle_plate"
              label={t('trust.vehicle_plate')}
              placeholder={t('trust.vehicle_plate_ph')}
              value={plate}
              onChangeText={setPlate}
              autoCapitalize="characters"
            />
            <Button
              testID="trust-vehicle-save"
              label={t('trust.vehicle_save')}
              onPress={onSave}
              variant="primary"
              loading={submit.isPending}
            />
            {submit.isSuccess ? (
              <Txt style={styles.saved}>{t('trust.vehicle_saved')}</Txt>
            ) : null}
          </Card>

          {/* Documents */}
          <Txt style={styles.section}>{t('trust.docs_title')}</Txt>
          {documents.isLoading ? (
            <ActivityIndicator color={colors.brand[500]} />
          ) : loadFailed(documents) ? (
            <LoadError testID="trust-docs-load-error" onRetry={() => void documents.refetch()} />
          ) : docs.length === 0 ? (
            <Txt style={styles.empty}>{t('trust.docs_empty')}</Txt>
          ) : (
            docs.map((d: DocumentDto) => <DocumentRow key={d.id} doc={d} />)
          )}
          <Button
            testID="trust-add-doc"
            label={t('trust.add_doc')}
            onPress={() => setAddOpen(true)}
            variant="cta"
          />
        </ScrollView>
      )}

      <AddDocumentSheet visible={addOpen} onClose={() => setAddOpen(false)} />
    </PanelScreen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing['2xl'] },
  carte: { gap: spacing.md },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.md },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: { fontSize: fontSize.md, fontWeight: '600', color: colors.onBlue[100] },
  section: {
    fontSize: fontSize.lg,
    fontWeight: '800',
    color: colors.brand[600],
    marginTop: spacing.lg,
  },
  saved: { color: colors.text.green, fontSize: fontSize.sm, fontWeight: '700' },
  empty: { fontSize: fontSize.md, color: colors.neutral[500] },
});
