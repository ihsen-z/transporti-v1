import { fireEvent, render, screen } from '@testing-library/react-native';
import i18n from '@/core/i18n'; // init i18n (effet de bord) : les libellés viennent de là.
import { ChatView } from './ChatView';

// Audit du 25/12 — le champ était vidé AVANT l'envoi, sans `onError` : sur
// réseau instable le texte disparaissait, l'envoi échouait, rien ne le disait.

interface EtatEnvoi {
  isPending: boolean;
  error: { kind: string } | null;
}
type Options = { onSuccess?: () => void };

const mockMutate = jest.fn<void, [{ jobId: number; content: string }, Options?]>();
let mockEnvoi: EtatEnvoi = { isPending: false, error: null };
const mockUseJobMessages = jest.fn();

jest.mock('../api/useSendMessage', () => ({
  useSendMessage: () => ({ mutate: mockMutate, ...mockEnvoi }),
}));
jest.mock('../api/useJobMessages', () => ({
  useJobMessages: () => mockUseJobMessages(),
}));
jest.mock('@/core/auth/authStore', () => ({
  useAuthStore: (selecteur: (s: { user: { id: number } }) => unknown) =>
    selecteur({ user: { id: 1 } }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>(
    'react-native-safe-area-context',
  ),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const filVide = {
  isLoading: false,
  isError: false,
  data: { messages: [], conversation: { is_locked: false }, total_count: 0 },
};

beforeEach(() => {
  mockMutate.mockReset();
  mockEnvoi = { isPending: false, error: null };
  mockUseJobMessages.mockReturnValue(filVide);
});

describe('envoi d un message', () => {
  it('envoi en échec : le texte RESTE dans le champ et l erreur est affichée', () => {
    const { rerender } = render(<ChatView jobId={8} />);
    fireEvent.changeText(screen.getByTestId('chat-message-input'), 'Je suis devant');
    fireEvent.press(screen.getByTestId('chat-send'));

    expect(mockMutate).toHaveBeenCalledWith(
      { jobId: 8, content: 'Je suis devant' },
      expect.anything(),
    );
    // La mutation échoue : `onSuccess` n'est jamais appelé.
    mockEnvoi = { isPending: false, error: { kind: 'network' } };
    rerender(<ChatView jobId={8} />);

    expect(screen.getByTestId('chat-message-input').props.value).toBe('Je suis devant');
    expect(screen.getByTestId('chat-send-error')).toBeTruthy();
    expect(screen.getByText(i18n.t('messaging.errors.network'))).toBeTruthy();
  });

  it('envoi réussi : le champ est vidé', () => {
    mockMutate.mockImplementation((_vars, options) => options?.onSuccess?.());
    render(<ChatView jobId={8} />);
    fireEvent.changeText(screen.getByTestId('chat-message-input'), 'Bien reçu');
    fireEvent.press(screen.getByTestId('chat-send'));

    expect(screen.getByTestId('chat-message-input').props.value).toBe('');
    expect(screen.queryByTestId('chat-send-error')).toBeNull();
  });

  it('pendant l envoi : le bouton est inactif, pas de double envoi', () => {
    mockEnvoi = { isPending: true, error: null };
    render(<ChatView jobId={8} />);
    fireEvent.changeText(screen.getByTestId('chat-message-input'), 'Une fois');
    fireEvent.press(screen.getByTestId('chat-send'));

    expect(screen.getByTestId('chat-send').props.accessibilityState.disabled).toBe(true);
    expect(mockMutate).not.toHaveBeenCalled();
  });
});

describe('chargement du fil', () => {
  it('fil en échec : erreur et « Réessayer », PAS « Aucun message »', () => {
    const refetch = jest.fn();
    mockUseJobMessages.mockReturnValue({
      isLoading: false,
      isError: true,
      data: undefined,
      refetch,
    });
    render(<ChatView jobId={8} />);

    expect(screen.getByTestId('chat-load-error')).toBeTruthy();
    expect(screen.queryByText(i18n.t('messaging.no_messages'))).toBeNull();

    fireEvent.press(screen.getByTestId('chat-load-error-cta'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('fil réellement vide : « Aucun message » reste', () => {
    render(<ChatView jobId={8} />);
    expect(screen.getByText(i18n.t('messaging.no_messages'))).toBeTruthy();
  });
});
