import { renderHook } from '@testing-library/react-native';
import { useSheetInset } from './useSheetInset';

const mockClavier = jest.fn();
jest.mock('./useKeyboardHeight', () => ({ useKeyboardHeight: () => mockClavier() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }),
}));

// Recette du 09/12 : le clavier recouvrait le champ et le bouton d'envoi de
// toutes les feuilles à saisie (avis, litige, contre-proposition, retrait…).
describe('useSheetInset', () => {
  it('clavier fermé : marge de design plus barre de gestes, sans décalage', () => {
    mockClavier.mockReturnValue(0);
    const { result } = renderHook(() => useSheetInset(20));
    expect(result.current).toEqual({ paddingBottom: 44 });
  });

  it('clavier ouvert : la feuille remonte de sa hauteur', () => {
    mockClavier.mockReturnValue(300);
    const { result } = renderHook(() => useSheetInset(20));
    expect(result.current).toEqual({ paddingBottom: 20, marginBottom: 300 });
  });
});
