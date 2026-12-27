import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import '@/core/i18n'; // init i18n (effet de bord) : les libellés viennent de là.
import { DeliveryProofPicker } from './DeliveryProofPicker';
import { PHOTO_PICK_QUALITY } from '@/core/api/uploadConfig';

// Audit du 25/12 — la preuve partait en pleine résolution et, en cas d'échec,
// la photo était perdue : il fallait la refaire, colis déjà remis.

const mockLaunchCamera = jest.fn();
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: () => Promise.resolve({ granted: true }),
  launchCameraAsync: (options: unknown) => mockLaunchCamera(options),
}));

const mockMutateAsync = jest.fn();
// On garde la vraie classe d'erreur ; seul le hook d'envoi est doublé. Le
// client HTTP n'est jamais appelé : inutile de charger son stockage de jetons.
jest.mock('@/core/api/client', () => ({ apiClient: {} }));
jest.mock('@/core/api/usePhotoUpload', () => ({
  ...jest.requireActual<typeof import('@/core/api/usePhotoUpload')>(
    '@/core/api/usePhotoUpload',
  ),
  useUploadPhoto: () => ({ mutateAsync: mockMutateAsync, isPending: false }),
}));

const PHOTO = { uri: 'file:///cache/preuve.jpg', fileName: 'preuve.jpg', mimeType: 'image/jpeg' };

beforeEach(() => {
  mockLaunchCamera.mockReset();
  mockMutateAsync.mockReset();
  mockLaunchCamera.mockResolvedValue({ canceled: false, assets: [PHOTO] });
});

async function photographier() {
  await act(async () => {
    fireEvent.press(screen.getByTestId('mission-proof-capture'));
  });
}

describe('DeliveryProofPicker', () => {
  it('demande une photo compressée, jamais la pleine résolution', async () => {
    mockMutateAsync.mockResolvedValue('https://cdn/preuve.jpg');
    render(<DeliveryProofPicker photoUrl={null} onChange={jest.fn()} />);
    await photographier();

    expect(PHOTO_PICK_QUALITY).toBe(0.5);
    expect(mockLaunchCamera).toHaveBeenCalledWith(
      expect.objectContaining({ quality: PHOTO_PICK_QUALITY }),
    );
  });

  it('envoi en échec : la photo est CONSERVÉE et peut être renvoyée', async () => {
    const onChange = jest.fn();
    mockMutateAsync.mockRejectedValueOnce(new Error('Network Error'));
    render(<DeliveryProofPicker photoUrl={null} onChange={onChange} />);
    await photographier();

    // La photo prise est toujours là, avec l'erreur et « Réessayer ».
    await waitFor(() => expect(screen.getByTestId('mission-proof-error')).toBeTruthy());
    expect(screen.getByTestId('mission-proof-pending').props.source).toEqual({
      uri: PHOTO.uri,
    });
    expect(onChange).not.toHaveBeenCalled();

    // Le renvoi réutilise LA MÊME photo : la caméra n'est pas rouverte.
    mockMutateAsync.mockResolvedValueOnce('https://cdn/preuve.jpg');
    await act(async () => {
      fireEvent.press(screen.getByTestId('mission-proof-retry'));
    });

    expect(mockLaunchCamera).toHaveBeenCalledTimes(1);
    expect(mockMutateAsync).toHaveBeenLastCalledWith(PHOTO);
    expect(onChange).toHaveBeenCalledWith('https://cdn/preuve.jpg');
    expect(screen.queryByTestId('mission-proof-error')).toBeNull();
  });

  it('on peut renoncer à la photo en attente', async () => {
    mockMutateAsync.mockRejectedValueOnce(new Error('Network Error'));
    render(<DeliveryProofPicker photoUrl={null} onChange={jest.fn()} />);
    await photographier();
    await waitFor(() => expect(screen.getByTestId('mission-proof-discard')).toBeTruthy());

    fireEvent.press(screen.getByTestId('mission-proof-discard'));

    expect(screen.queryByTestId('mission-proof-pending')).toBeNull();
    expect(screen.getByTestId('mission-proof-capture')).toBeTruthy();
  });
});
