import axios from 'axios';
import { reportError } from '@/core/observability';
import { pushTokenStore } from './pushTokenStore';
import { unregisterDevice } from './unregisterDevice';

// Contrat : l'appel part vers la bonne route avec le bon jeton, et RIEN ne
// remonte à l'appelant — la déconnexion ne doit jamais dépendre du réseau.

jest.mock('axios', () => ({
  delete: jest.fn(),
  isAxiosError: (err: unknown) =>
    typeof err === 'object' && err !== null && 'isAxiosError' in err,
}));

jest.mock('@/core/env', () => ({ env: { apiBaseUrl: 'https://api.test/api/v1' } }));
jest.mock('@/core/observability', () => ({ reportError: jest.fn() }));
jest.mock('./pushTokenStore', () => ({
  pushTokenStore: { get: jest.fn(), set: jest.fn(), clear: jest.fn() },
}));

const del = axios.delete as jest.MockedFunction<typeof axios.delete>;
const getToken = pushTokenStore.get as jest.MockedFunction<typeof pushTokenStore.get>;
const TOKEN = 'ExponentPushToken[abc123]';

beforeEach(() => {
  jest.clearAllMocks();
  getToken.mockReturnValue(TOKEN);
  del.mockResolvedValue({ status: 200 });
});

it('appelle DELETE sur le jeton encodé, avec le jeton d accès, puis l oublie', async () => {
  await unregisterDevice('access-1');

  expect(del).toHaveBeenCalledWith(
    'https://api.test/api/v1/notifications/devices/ExponentPushToken%5Babc123%5D/',
    { timeout: 4000, headers: { Authorization: 'Bearer access-1' } },
  );
  expect(pushTokenStore.clear).toHaveBeenCalledTimes(1);
});

it('ne fait aucun appel sans jeton de push mémorisé ou sans jeton d accès', async () => {
  getToken.mockReturnValue(null);
  await unregisterDevice('access-1');
  getToken.mockReturnValue(TOKEN);
  await unregisterDevice(null);

  expect(del).not.toHaveBeenCalled();
});

it('avale une panne réseau et la journalise', async () => {
  del.mockRejectedValue(new Error('Network Error'));

  await expect(unregisterDevice('access-1')).resolves.toBeUndefined();
  expect(reportError).toHaveBeenCalledTimes(1);
});

it('ne journalise pas un 404 : le jeton était déjà inactif', async () => {
  del.mockRejectedValue({ isAxiosError: true, response: { status: 404 } });

  await expect(unregisterDevice('access-1')).resolves.toBeUndefined();
  expect(reportError).not.toHaveBeenCalled();
});

it('ne lève rien même si le stockage local est indisponible', async () => {
  getToken.mockImplementation(() => {
    throw new Error('MMKV indisponible');
  });

  await expect(unregisterDevice('access-1')).resolves.toBeUndefined();
  expect(del).not.toHaveBeenCalled();
});
