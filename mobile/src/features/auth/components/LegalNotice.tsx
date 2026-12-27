import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Txt } from '@/shared/ui/Txt';
import { showToast } from '@/shared/ui/toastStore';
import { env } from '@/core/env';
import { colors, fontSize, spacing, TOUCH_TARGET } from '@/shared/theme';

// Mention légale sous le bouton d'inscription.
//
// L'inscription collecte nom, téléphone et e-mail : Google Play exige que la
// politique de confidentialité soit lisible AVANT la création du compte, pas
// seulement depuis le profil d'un utilisateur déjà inscrit.
//
// Une phrase d'information, pas une case à cocher : le serveur n'enregistre
// aucun consentement, une case en façade promettrait une preuve qui n'existe
// pas.
//
// Les liens sont sur leur propre ligne et non dans la phrase : un mot cliquable
// au milieu d'un texte ne fait pas les 44 dp de la charte.
//
// Même repli que `ExternalLinkRow` : pas d'URL, pas de lien. Et sans aucune des
// deux URL, pas de phrase — on n'annonce pas des textes introuvables.
export function LegalNotice() {
  const { t } = useTranslation();
  const liens = [
    { testID: 'register-legal-terms', url: env.termsUrl, label: t('auth.register.legal_terms') },
    {
      testID: 'register-legal-privacy',
      url: env.privacyUrl,
      label: t('auth.register.legal_privacy'),
    },
  ].filter((lien) => lien.url.length > 0);

  if (liens.length === 0) return null;

  // Un échec d'ouverture se dit : sans message, l'appui paraît ignoré.
  const ouvrir = (url: string) => {
    void Linking.openURL(url).catch(() => showToast(t('profile.link_failed')));
  };

  return (
    <View testID="register-legal" style={styles.wrap}>
      <Txt style={styles.text}>{t('auth.register.legal_notice')}</Txt>
      <View style={styles.links}>
        {liens.map((lien) => (
          <Pressable
            key={lien.testID}
            testID={lien.testID}
            style={styles.link}
            onPress={() => ouvrir(lien.url)}
            accessibilityRole="link"
            accessibilityLabel={lien.label}
          >
            <Txt style={styles.linkText}>{lien.label}</Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  text: {
    fontSize: fontSize.sm,
    lineHeight: fontSize.sm * 1.5,
    color: colors.neutral[500],
    textAlign: 'center',
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: spacing.lg,
  },
  link: { minHeight: TOUCH_TARGET, justifyContent: 'center' },
  linkText: { fontSize: fontSize.sm, fontWeight: '700', color: colors.brand[600] },
});
