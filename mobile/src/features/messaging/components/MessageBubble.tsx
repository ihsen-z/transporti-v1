import { StyleSheet, View } from 'react-native';
import { colors, spacing, fontSize, radii } from '@/shared/theme';
import type { MessageDto } from '../api/dto';
import { Txt } from '@/shared/ui/Txt';
import { useTranslation } from 'react-i18next';
import { texteDuMessage } from '../model/systemMessage';

interface Props {
  message: MessageDto;
  mine: boolean;
}

export function MessageBubble({ message, mine }: Props) {
  const { t } = useTranslation();
  // Message système : une pastille grise centrée, pour qu'on le distingue
  // d'un message écrit par une personne sans avoir à lire de l'italique.
  if (message.is_system) {
    return (
      <View style={styles.systemWrap}>
        <Txt style={styles.system}>{texteDuMessage(message, t)}</Txt>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, mine ? styles.mineWrap : styles.otherWrap]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.other]}>
        {!mine ? <Txt style={styles.sender}>{message.sender_name}</Txt> : null}
        <Txt style={mine ? styles.textMine : styles.textOther}>{message.content}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginVertical: spacing.xs, maxWidth: '82%' },
  mineWrap: { alignSelf: 'flex-end' },
  otherWrap: { alignSelf: 'flex-start' },
  bubble: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radii.lg },
  mine: { backgroundColor: colors.brand[600], borderBottomRightRadius: radii.md },
  other: { backgroundColor: colors.neutral[100], borderBottomLeftRadius: radii.md },
  sender: { fontSize: fontSize.sm, fontWeight: '700', color: colors.brand[600], marginBottom: 2 },
  textMine: { fontSize: fontSize.md, color: colors.neutral[0] },
  textOther: { fontSize: fontSize.md, color: colors.neutral[900] },
  systemWrap: {
    alignSelf: 'center',
    maxWidth: '92%',
    marginVertical: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.tagBg,
  },
  // `slate` et non neutral[500] : 6,75:1 sur ce fond, contre 4,30:1.
  system: { fontSize: fontSize.sm, lineHeight: 19, color: colors.slate, textAlign: 'center' },
});
