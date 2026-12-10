import { I18nManager, StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { resolveFontFamily } from '@/shared/theme/typography';

// <Text> de la charte : applique Inter (FR) / Cairo (AR) avec la bonne graisse.
// RN ne relie pas fontWeight -> fichier de police custom : on résout la famille
// nous-mêmes depuis le fontWeight présent dans le style + la langue courante.
// Drop-in de <Text> (mêmes props) ; s'abonne à i18n pour suivre la langue.
//
// Alignement en arabe : Android aligne un texte selon SES lettres, pas selon
// l'écran. Un titre en lettres latines (« Tunis → Sfax », un nom, un montant)
// restait donc collé à gauche au milieu d'un écran aligné à droite. Quand
// l'interface est en droite-à-gauche et que le style ne dit rien, on aligne
// sur le côté de début.
//
// PIÈGE vérifié sur émulateur : en droite-à-gauche, React Native ÉCHANGE déjà
// `left` et `right`. Le côté de début s'écrit donc `left` (affiché à droite) ;
// écrire `right` colle tout à gauche. Un `textAlign` explicite (centré, par
// exemple) reste prioritaire.
export function Txt({ style, ...rest }: TextProps) {
  const { i18n } = useTranslation();
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  const fontFamily = resolveFontFamily(flat?.fontWeight, i18n.language);
  const alignement: TextStyle | null =
    I18nManager.isRTL && flat?.textAlign === undefined ? { textAlign: 'left' } : null;
  // L'arabe est une écriture liée : on ne l'interlettre jamais. Vu sur
  // émulateur, un interlettrage négatif fausse en plus la mesure d'Android,
  // et tout bouton de deux mots (« تسجيل الخروج ») passait sur deux lignes.
  const interlettrage: TextStyle | null =
    i18n.language.startsWith('ar') && flat?.letterSpacing ? { letterSpacing: 0 } : null;
  return <Text {...rest} style={[alignement, style, interlettrage, { fontFamily }]} />;
}
