import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/core/i18n'; // init i18n (effet de bord) : les libellés viennent de là.
import { RequestCard } from './RequestCard';
import { useToastStore } from '@/shared/ui/toastStore';
import type { TripRequestDto } from '../api/dto';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// Le serveur répond « oui » tout de suite : on ne teste ici que ce que la
// carte FAIT de ce oui.
const mockMutate = jest.fn(
  (_variables: unknown, options?: { onSuccess?: () => void }) => options?.onSuccess?.(),
);
jest.mock('../api/useRespondRequest', () => ({
  useRespondRequest: () => ({ mutate: mockMutate, isPending: false, error: null }),
}));

const demande: TripRequestDto = {
  id: 5,
  job: 209,
  status: 'PENDING',
  description: 'Cartons',
  proposed_price: '170.00',
  payment_method: 'COD',
  counter_price: null,
  response_message: '',
  client_name: 'Leila B.',
  goods_type: '',
  weight_kg: null,
  volume_m3: null,
  pickup_address: '',
  pickup_governorate: '',
  pickup_from: null,
  pickup_until: null,
  photos: [],
  job_pickup: 'Sfax',
  job_dropoff: 'Tunis',
  job_date: '2026-12-15T12:00:00Z',
  created_at: '2026-12-09T18:23:00Z',
};

// Recette du 09/12 : après « Accepter », la carte quittait la liste sans un
// mot. Le transporteur ne savait pas si son choix était enregistré.
describe('RequestCard', () => {
  beforeEach(() => {
    mockMutate.mockClear();
    useToastStore.getState().hide();
  });

  it('confirme l acceptation par un message', () => {
    render(<RequestCard request={demande} jobId={209} />);
    fireEvent.press(screen.getByTestId('request-5-accept'));

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(useToastStore.getState().message).toMatch(/acceptée/i);
  });

  it('confirme aussi le refus', () => {
    render(<RequestCard request={demande} jobId={209} />);
    fireEvent.press(screen.getByTestId('request-5-reject'));

    expect(useToastStore.getState().message).toMatch(/refusée/i);
  });
});
