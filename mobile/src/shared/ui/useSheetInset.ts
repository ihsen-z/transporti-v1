import type { ViewStyle } from 'react-native';
import { useKeyboardHeight } from '@/shared/ui/useKeyboardHeight';
import { useSheetBottomPadding } from '@/shared/ui/useSheetBottomPadding';

/**
 * Marges basses d'une feuille modale, clavier fermé ou ouvert.
 *
 * Sous Android 15 et plus (bord à bord imposé), la fenêtre n'est plus
 * redimensionnée à l'ouverture du clavier : il recouvrait le champ et le
 * bouton d'envoi de toute feuille à saisie. Recette du 09/12 : commentaire
 * d'avis, motif de litige, contre-proposition, retrait… huit feuilles.
 *
 * - Clavier fermé : la marge de design, plus la barre de gestes.
 * - Clavier ouvert : la feuille remonte de la hauteur du clavier ; la barre de
 *   gestes est dessous, sa marge n'a plus lieu d'être.
 */
export function useSheetInset(designPadding: number): ViewStyle {
  const reposee = useSheetBottomPadding(designPadding);
  const clavier = useKeyboardHeight();
  return clavier > 0
    ? { paddingBottom: designPadding, marginBottom: clavier }
    : { paddingBottom: reposee };
}
