import { AppState, type AppStateStatus } from 'react-native';
import * as Notifications from 'expo-notifications';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useAuthStore, type AuthUser } from '@/core/auth/authStore';
import { pushTokenStore } from './pushTokenStore';
import { oublierReponses } from './handledResponses';
import { usePushNotifications } from './usePushNotifications';

// Deux régressions verrouillées ici : un enregistrement raté n'était jamais
// retenté, et un même appui sur une notification naviguait deux fois.

const TOKEN = 'ExponentPushToken[abc]';
const mockRegister = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: 'ExponentPushToken[abc]' })),
  getLastNotificationResponseAsync: jest.fn(() => Promise.resolve(null)),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  AndroidImportance: { DEFAULT: 3 },
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock('@/core/env', () => ({ env: { easProjectId: 'projet', hasFirebaseConfig: true } }));
jest.mock('@/core/observability', () => ({ reportError: jest.fn() }));
jest.mock('@/core/auth/authStore', () => {
  const { create } = jest.requireActual<typeof import('zustand')>('zustand');
  return { useAuthStore: create(() => ({ user: null, status: 'authenticated' })) };
});
jest.mock('@/features/notifications/api/useRegisterDevice', () => ({
  useRegisterDevice: () => ({ mutateAsync: mockRegister }),
}));
jest.mock('./pushTokenStore', () => ({
  pushTokenStore: { get: jest.fn(), set: jest.fn(), clear: jest.fn() },
}));

const lastResponse = Notifications.getLastNotificationResponseAsync as jest.MockedFunction<
  typeof Notifications.getLastNotificationResponseAsync
>;

// Capture l'écouteur d'état de l'application pour simuler un retour au premier plan.
let onAppState: ((next: AppStateStatus) => void) | null = null;

function setUser(role: AuthUser['role'] | null): void {
  const user = role ? ({ role } as AuthUser) : null;
  act(() => useAuthStore.setState({ user }));
}

beforeEach(() => {
  jest.clearAllMocks();
  oublierReponses();
  onAppState = null;
  useAuthStore.setState({ user: null, status: 'authenticated' });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    onAppState = listener;
    return { remove: jest.fn() };
  });
});

describe('enregistrement du téléphone', () => {
  it('mémorise le jeton une fois le serveur d accord', async () => {
    mockRegister.mockResolvedValue(undefined);
    renderHook(() => usePushNotifications());

    await waitFor(() => expect(pushTokenStore.set).toHaveBeenCalledWith(TOKEN));
    expect(mockRegister).toHaveBeenCalledTimes(1);
  });

  it('retente au retour au premier plan après un échec, pas avant', async () => {
    mockRegister.mockRejectedValueOnce(new Error('Network Error'));
    mockRegister.mockResolvedValueOnce(undefined);
    const { rerender } = renderHook(() => usePushNotifications());

    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(1));
    // Un simple nouveau rendu ne relance rien : pas de boucle d'essais.
    rerender({});
    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(pushTokenStore.set).not.toHaveBeenCalled();

    act(() => onAppState?.('active'));

    await waitFor(() => expect(pushTokenStore.set).toHaveBeenCalledWith(TOKEN));
    expect(mockRegister).toHaveBeenCalledTimes(2);
  });

  it('ne retente pas après un succès', async () => {
    mockRegister.mockResolvedValue(undefined);
    renderHook(() => usePushNotifications());
    await waitFor(() => expect(pushTokenStore.set).toHaveBeenCalledTimes(1));

    act(() => onAppState?.('active'));

    expect(mockRegister).toHaveBeenCalledTimes(1);
  });
});

describe('appui sur une notification (démarrage à froid)', () => {
  const reponse = {
    actionIdentifier: 'default',
    notification: {
      date: 0,
      request: {
        identifier: 'notif-1',
        trigger: null,
        content: { data: { type: 'TRIP_REQUEST_ACCEPTED', job_id: 7 } },
      },
    },
  } as unknown as Notifications.NotificationResponse;

  it('ne navigue qu une fois, même quand le rôle change ensuite', async () => {
    mockRegister.mockResolvedValue(undefined);
    lastResponse.mockResolvedValue(reponse);
    renderHook(() => usePushNotifications());
    // Profil pas encore chargé : aucune route, la réponse reste en attente.
    await waitFor(() => expect(lastResponse).toHaveBeenCalledTimes(1));
    expect(mockPush).not.toHaveBeenCalled();

    setUser('CLIENT');
    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));

    // L'effet est rejoué (changement de rôle) : la même réponse revient.
    setUser('TRANSPORTER');
    await waitFor(() => expect(lastResponse).toHaveBeenCalledTimes(3));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
});
