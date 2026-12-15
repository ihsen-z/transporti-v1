import { renderHook, waitFor } from '@testing-library/react-native';
import i18n from '@/core/i18n';
import { apiClient } from '@/core/api/client';
import { useAuthStore, type AuthUser } from '@/core/auth/authStore';
import { appStorage } from '@/core/storage/appStorage';
import { useSyncLanguage } from './useSyncLanguage';

jest.mock('@/core/api/client', () => ({ apiClient: { put: jest.fn() } }));
const put = apiClient.put as jest.Mock;

const connecter = (id: number) => useAuthStore.setState({ user: { id } as AuthUser });

describe('useSyncLanguage', () => {
  beforeEach(async () => {
    put.mockReset().mockResolvedValue({});
    appStorage.remove('transporti.lang.synced');
    useAuthStore.setState({ user: null });
    await i18n.changeLanguage('ar');
  });

  it('envoie la langue de l écran, une seule fois par compte', async () => {
    connecter(7);
    await renderHook(() => useSyncLanguage());
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('auth/profile/', {
        profile: { language_pref: 'ar' },
      }),
    );
    await waitFor(() =>
      expect(appStorage.getString('transporti.lang.synced')).toBe('7:ar'),
    );

    await renderHook(() => useSyncLanguage());
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('n envoie rien sans session', async () => {
    await renderHook(() => useSyncLanguage());
    expect(put).not.toHaveBeenCalled();
  });

  it('réessaie au lancement suivant après un échec', async () => {
    put.mockRejectedValueOnce(new Error('réseau'));
    connecter(7);
    await renderHook(() => useSyncLanguage());
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    await renderHook(() => useSyncLanguage());
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  });
});
