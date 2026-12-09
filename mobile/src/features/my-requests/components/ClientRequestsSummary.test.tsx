import { render, screen } from '@testing-library/react-native';
import '@/core/i18n'; // init i18n (effet de bord) : les libellés viennent de là.
import { ClientRequestsSummary } from './ClientRequestsSummary';
import type { MyRequestDto } from '../api/dto';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const mockUseMyRequests = jest.fn();
jest.mock('../api/useMyRequests', () => ({
  useMyRequests: () => mockUseMyRequests(),
}));

function acceptee(paiement: MyRequestDto['payment_method']): MyRequestDto {
  return {
    id: 1,
    job: 1,
    status: 'ACCEPTED',
    proposed_price: '100.00',
    payment_method: paiement,
    counter_price: null,
    response_message: '',
    job_pickup: 'Tunis',
    job_dropoff: 'Sousse',
    job_date: '2026-12-10T14:00:00Z',
    created_at: '2026-12-09T09:00:00Z',
  };
}

// Recette du 09/12 : l'accueil annonçait « 1 attend votre paiement » pour une
// course en espèces, où rien n'est dû avant la livraison.
describe('ClientRequestsSummary', () => {
  it('n annonce pas de paiement pour une course en espèces', () => {
    mockUseMyRequests.mockReturnValue({ isLoading: false, data: [acceptee('COD')] });
    render(<ClientRequestsSummary />);

    expect(screen.getByTestId('home-client-requests')).toBeTruthy();
    expect(screen.queryByText(/attend votre paiement/i)).toBeNull();
  });

  it('annonce le paiement quand il se fait en ligne', () => {
    mockUseMyRequests.mockReturnValue({ isLoading: false, data: [acceptee('DIGITAL')] });
    render(<ClientRequestsSummary />);

    expect(screen.getByText(/1 attend votre paiement/i)).toBeTruthy();
  });
});
