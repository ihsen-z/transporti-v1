import * as ImagePicker from 'expo-image-picker';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import i18n from '@/core/i18n';
import { AddDocumentSheet } from './AddDocumentSheet';

// Régression : la feuille demandait la permission « galerie » puis abandonnait
// en cas de refus. Le sélecteur de photos n'en a pas besoin — un transporteur
// qui refusait ne pouvait plus envoyer ses pièces de vérification.

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(() =>
    Promise.resolve({ granted: false, status: 'denied' }),
  ),
}));

jest.mock('../api/useUploadDocument', () => ({
  useUploadDocument: () => ({
    mutate: jest.fn(),
    reset: jest.fn(),
    isPending: false,
    isSuccess: false,
    error: null,
  }),
}));

// Pas de fournisseur de zones sûres sous Jest : la feuille lit zéro partout.
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>(
    'react-native-safe-area-context',
  ),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const launch = ImagePicker.launchImageLibraryAsync as jest.MockedFunction<
  typeof ImagePicker.launchImageLibraryAsync
>;

beforeEach(() => {
  jest.clearAllMocks();
});

it('ouvre la galerie sans demander de permission, images seulement', async () => {
  launch.mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///cache/cin.jpg', width: 10, height: 10 }],
  });
  render(<AddDocumentSheet visible onClose={jest.fn()} />);

  fireEvent.press(screen.getByTestId('add-document-pick-image'));

  await waitFor(() => {
    expect(screen.getByText(i18n.t('trust.image_selected'))).toBeTruthy();
  });
  expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
  expect(launch).toHaveBeenCalledWith({ mediaTypes: ['images'], quality: 0.7 });
  expect(screen.queryByTestId('add-document-form-error')).toBeNull();
});
