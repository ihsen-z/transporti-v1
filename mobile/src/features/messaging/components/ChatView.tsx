import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/shared/ui/icons';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/core/auth/authStore';
import { colors, spacing, fontSize, radii, TOUCH_TARGET } from '@/shared/theme';
import type { MessageDto } from '../api/dto';
import { useJobMessages } from '../api/useJobMessages';
import { useSendMessage } from '../api/useSendMessage';
import { MessageBubble } from './MessageBubble';
import { Txt } from '@/shared/ui/Txt';
import { FormMessage } from '@/shared/ui/FormMessage';
import { LoadError, loadFailed } from '@/shared/ui/LoadError';
import { useConnectionErrorText } from '@/shared/ui/useConnectionErrorText';

export function ChatView({ jobId }: { jobId: number }) {
  const { t } = useTranslation();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const messagesQ = useJobMessages(jobId);
  const send = useSendMessage();
  const [text, setText] = useState('');
  // Le bas de l'écran appartient au système (barre de gestes) : la saisie et
  // la mention « verrouillée » se posent au-dessus, jamais dedans.
  const insets = useSafeAreaInsets();
  const margeBasse = Math.max(insets.bottom, spacing.md);

  const locked = messagesQ.data?.conversation?.is_locked ?? false;
  const messages = messagesQ.data?.messages ?? [];
  // 5.3 : `limit=100` est une troncature dure côté serveur, pas une
  // pagination — au-delà, les messages les plus anciens sont invisibles sans
  // qu'aucun indice ne le signale.
  const truncated = (messagesQ.data?.total_count ?? 0) > messages.length;

  // Hors connexion ou serveur qui se réveille : on dit la vraie cause.
  const connexion = useConnectionErrorText();

  const onSend = () => {
    const content = text.trim();
    // `isPending` : un second appui pendant l'envoi doublerait le message.
    if (!content || send.isPending) return;
    // Le champ n'est vidé qu'AU SUCCÈS. Vidé avant l'appel, un envoi raté sur
    // réseau instable faisait disparaître le texte sans rien dire. On ne
    // vide que si le texte n'a pas changé entre-temps.
    send.mutate(
      { jobId, content },
      { onSuccess: () => setText((actuel) => (actuel.trim() === content ? '' : actuel)) },
    );
  };

  const sendError = send.error
    ? send.error.kind === 'network'
      ? (connexion ?? t('messaging.errors.network'))
      : t(`messaging.errors.${send.error.kind}`)
    : null;

  return (
    <View style={styles.feuille}>
      {messagesQ.isLoading ? (
        <ActivityIndicator style={styles.loader} color={colors.brand[500]} />
      ) : loadFailed(messagesQ) ? (
        // Sans cette branche, un fil qui n'a pas pu se charger affichait
        // « Aucun message » : faux, et invitant à réécrire ce qui existe déjà.
        <View style={styles.erreurChargement}>
          <LoadError testID="chat-load-error" onRetry={() => void messagesQ.refetch()} />
        </View>
      ) : messages.length === 0 ? (
        <Txt style={styles.empty}>{t('messaging.no_messages')}</Txt>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(m: MessageDto) => String(m.id)}
          contentContainerStyle={styles.list}
          // Les messages arrivent du plus récent au plus ancien. `inverted`
          // les affiche comme une conversation : le plus récent en bas, près
          // de la saisie, et l'on remonte pour lire l'historique. Le « pied »
          // de liste se retrouve donc tout en haut, côté messages anciens :
          // l'endroit naturel pour signaler qu'il y en a d'autres.
          inverted
          ListFooterComponent={
            truncated ? (
              <Txt style={styles.truncated}>{t('messaging.truncated')}</Txt>
            ) : null
          }
          renderItem={({ item }) => (
            <MessageBubble
              message={item}
              mine={item.sender !== null && item.sender === userId}
            />
          )}
        />
      )}

      {locked ? (
        <Txt style={[styles.locked, { paddingBottom: margeBasse }]}>
          {t('messaging.locked')}
        </Txt>
      ) : (
        <>
        {sendError ? (
          <View style={styles.sendError}>
            <FormMessage testID="chat-send-error">{sendError}</FormMessage>
          </View>
        ) : null}
        <View style={[styles.inputRow, { paddingBottom: margeBasse }]}>
          <TextInput
            testID="chat-message-input"
            accessibilityLabel={t('messaging.input_ph')}
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder={t('messaging.input_ph')}
            placeholderTextColor={colors.neutral[400]}
            multiline
          />
          <Pressable
            testID="chat-send"
            accessibilityRole="button"
            accessibilityLabel={t('messaging.send_a11y')}
            accessibilityState={{ disabled: send.isPending, busy: send.isPending }}
            style={[styles.sendBtn, send.isPending ? styles.sendBtnBusy : null]}
            onPress={onSend}
            disabled={send.isPending}
          >
            {send.isPending ? (
              <ActivityIndicator color={colors.neutral[0]} />
            ) : (
              <Icon name="send" size={20} color={colors.neutral[0]} />
            )}
          </Pressable>
        </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Feuille blanche posée sur le bas du bandeau bleu, comme les cartes des
  // autres écrans : sans elle, le premier message passait sous le bandeau.
  feuille: {
    flex: 1,
    backgroundColor: colors.neutral[0],
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    overflow: 'hidden',
  },
  loader: { marginTop: spacing['2xl'] },
  // `flex: 1` : garde la saisie en bas pendant que l'erreur occupe le fil.
  erreurChargement: { flex: 1, justifyContent: 'center' },
  sendError: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  sendBtnBusy: { opacity: 0.6 },
  list: { padding: spacing.lg },
  empty: { textAlign: 'center', color: colors.neutral[500], marginTop: spacing['2xl'] },
  truncated: {
    textAlign: 'center',
    color: colors.neutral[400],
    fontSize: fontSize.sm,
    fontStyle: 'italic',
    paddingVertical: spacing.md,
  },
  locked: {
    textAlign: 'center',
    color: colors.neutral[500],
    fontSize: fontSize.sm,
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.neutral[200],
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.neutral[200],
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: TOUCH_TARGET,
    borderWidth: 1,
    borderColor: colors.neutral[300],
    borderRadius: radii.input,
    backgroundColor: colors.neutral[50],
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    fontSize: fontSize.md,
    color: colors.neutral[900],
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.brand[500],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
