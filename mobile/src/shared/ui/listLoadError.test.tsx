import { fireEvent, render, screen } from '@testing-library/react-native';
import i18n from '@/core/i18n'; // init i18n (effet de bord) : les libellés viennent de là.
import { MissionsList } from '@/features/missions/components/MissionsList';
import { MyRequestsList } from '@/features/my-requests/components/MyRequestsList';

// Audit du 25/12 — une erreur réseau s'affichait comme une liste VIDE : un
// transporteur lisait « Aucune mission » alors que rien n'avait été chargé.
// Ces tests cassent si l'état d'erreur redevient l'état vide.

const mockUseMyMissions = jest.fn();
const mockUseMyRequests = jest.fn();

jest.mock('@/features/missions/api/useMyMissions', () => ({
  useMyMissions: () => mockUseMyMissions(),
}));
jest.mock('@/features/my-requests/api/useMyRequests', () => ({
  useMyRequests: () => mockUseMyRequests(),
}));
// Les cartes ont leurs propres hooks (mutations) et ne sont pas le sujet.
jest.mock('@/features/missions/components/MissionCard', () => ({ MissionCard: () => null }));
jest.mock('@/features/my-requests/components/MyRequestCard', () => ({
  MyRequestCard: () => null,
}));

const enEchec = (refetch = jest.fn()) => ({
  isLoading: false,
  isError: true,
  data: undefined,
  error: new Error('Network Error'),
  fetchStatus: 'idle',
  refetch,
});

describe('MissionsList', () => {
  it('chargement en échec : erreur et « Réessayer », PAS « Aucune mission »', () => {
    const refetch = jest.fn();
    mockUseMyMissions.mockReturnValue(enEchec(refetch));
    render(<MissionsList />);

    expect(screen.getByTestId('missions-load-error')).toBeTruthy();
    expect(screen.getByText(i18n.t('common.load_error.title'))).toBeTruthy();
    expect(screen.queryByText(i18n.t('missions.empty'))).toBeNull();

    fireEvent.press(screen.getByTestId('missions-load-error-cta'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('requête en pause faute de réseau, sans cache : erreur aussi', () => {
    mockUseMyMissions.mockReturnValue({
      isLoading: false,
      isError: false,
      data: undefined,
      fetchStatus: 'paused',
      refetch: jest.fn(),
    });
    render(<MissionsList />);

    expect(screen.getByTestId('missions-load-error')).toBeTruthy();
    expect(screen.queryByText(i18n.t('missions.empty'))).toBeNull();
  });

  it('vraie liste vide : l état vide reste', () => {
    mockUseMyMissions.mockReturnValue({ isLoading: false, isError: false, data: [] });
    render(<MissionsList />);

    expect(screen.getByText(i18n.t('missions.empty'))).toBeTruthy();
    expect(screen.queryByTestId('missions-load-error')).toBeNull();
  });

  it('rafraîchissement en échec AVEC cache : on garde ce qu on a', () => {
    mockUseMyMissions.mockReturnValue({ ...enEchec(), data: [] });
    render(<MissionsList />);

    expect(screen.queryByTestId('missions-load-error')).toBeNull();
  });
});

describe('MyRequestsList', () => {
  it('chargement en échec : erreur et « Réessayer », PAS « Aucune demande »', () => {
    const refetch = jest.fn();
    mockUseMyRequests.mockReturnValue(enEchec(refetch));
    render(<MyRequestsList />);

    expect(screen.getByTestId('mes-demandes-load-error')).toBeTruthy();
    expect(screen.queryByTestId('mes-demandes-vide')).toBeNull();

    fireEvent.press(screen.getByTestId('mes-demandes-load-error-cta'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('vraie liste vide : l état vide reste', () => {
    mockUseMyRequests.mockReturnValue({ isLoading: false, isError: false, data: [] });
    render(<MyRequestsList />);

    expect(screen.getByTestId('mes-demandes-vide')).toBeTruthy();
    expect(screen.queryByTestId('mes-demandes-load-error')).toBeNull();
  });
});
