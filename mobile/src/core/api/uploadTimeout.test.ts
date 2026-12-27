import MockAdapter from 'axios-mock-adapter';
import { apiClient } from './client';
import { UPLOAD_TIMEOUT_MS } from './uploadConfig';

// Mêmes doublures que client.test.ts : seul le délai des requêtes est sous test.
jest.mock('@/core/auth/tokenService', () => ({
  tokenService: {
    getAccess: () => Promise.resolve(null),
    getRefresh: () => Promise.resolve(null),
    setTokens: () => Promise.resolve(),
  },
}));
jest.mock('@/core/auth/authStore', () => ({
  useAuthStore: { getState: () => ({ logout: () => Promise.resolve() }) },
}));

const apiMock = new MockAdapter(apiClient);

beforeEach(() => {
  apiMock.reset();
});

describe('délai des requêtes', () => {
  it('un envoi multipart dispose de 90 secondes', async () => {
    // 15 s coupaient l'envoi d'une photo en 3G bien avant sa fin.
    apiMock.onPost('upload/photo/').reply(200, { url: 'https://cdn/x.jpg' });
    const form = new FormData();
    form.append('photo', 'contenu');

    await apiClient.post('upload/photo/', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    expect(UPLOAD_TIMEOUT_MS).toBe(90_000);
    expect(apiMock.history.post[0]?.timeout).toBe(UPLOAD_TIMEOUT_MS);
  });

  it('un appel JSON garde son délai de 15 secondes', async () => {
    apiMock.onPost('jobs/1/messages/').reply(201, {});

    await apiClient.post('jobs/1/messages/', { content: 'bonjour' });

    expect(apiMock.history.post[0]?.timeout).toBe(15_000);
  });

  it('un délai posé explicitement par l appelant est respecté', async () => {
    apiMock.onPost('upload/photo/').reply(200, {});

    await apiClient.post('upload/photo/', new FormData(), { timeout: 5_000 });

    expect(apiMock.history.post[0]?.timeout).toBe(5_000);
  });
});
