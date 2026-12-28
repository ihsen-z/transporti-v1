import { Linking, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/shared/ui/icons';
import { Txt } from '@/shared/ui/Txt';
import { showToast } from '@/shared/ui/toastStore';
import { isolerFragment } from '@/shared/format/sensLecture';
import { colors, fontSize, radii, spacing, TOUCH_TARGET } from '@/shared/theme';

interface Props {
  name: string;
  /** Absent avant l'accord : le serveur ne le sert qu'aux deux parties. */
  phone: string | null | undefined;
  testID: string;
}

/** Numéro de l'autre partie : un appui ouvre l'appel. */
export function PhoneLink({ name, phone, testID }: Props) {
  const { t } = useTranslation();
  if (!phone) return null;

  // Une tablette sans téléphone refuse l'appel : on le dit.
  const appeler = () => {
    void Linking.openURL(`tel:${phone}`).catch(() => showToast(t('missions.call_failed')));
  };

  return (
    <Pressable
      testID={testID}
      style={styles.lien}
      onPress={appeler}
      accessibilityRole="link"
      accessibilityLabel={t('missions.call_a11y', { name, phone })}
    >
      <Icon name="phone" size={20} color={colors.brand[600]} />
      <Txt style={styles.numero}>{isolerFragment(phone)}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  lien: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: TOUCH_TARGET,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.neutral[200],
    borderRadius: radii.md,
  },
  numero: { fontSize: fontSize.md, fontWeight: '700', color: colors.brand[600] },
});
