import { render, screen } from '@testing-library/react-native';
import '@/core/i18n'; // init i18n (effet de bord) : les libellés viennent de là.
import type { ReturnTripDto } from '../api/dto';
import { ReturnTripRow } from './ReturnTripRow';

function afficher(status: ReturnTripDto['status']) {
  const trajet = {
    id: 1,
    status,
    pickup_governorate: 'Sfax',
    dropoff_governorate: 'Tunis',
    scheduled_time: new Date(Date.now() + 5 * 86_400_000).toISOString(),
    available_capacity: '',
  } as ReturnTripDto;
  const rien = jest.fn();
  return render(
    <ReturnTripRow
      trajet={trajet}
      onProlonger={rien}
      onDupliquer={rien}
      onDepublier={rien}
    />,
  );
}

it('un trajet publié garde ses trois actions', async () => {
  await afficher('PUBLISHED');
  expect(screen.getByTestId('retours-ligne-prolonger')).toBeTruthy();
  expect(screen.getByTestId('retours-ligne-dupliquer')).toBeTruthy();
  expect(screen.getByTestId('retours-ligne-depublier')).toBeTruthy();
});

// Le serveur refuse ces actions hors publication : les montrer mènerait à
// « L'action n'a pas abouti ».
it.each([
  ['CANCELLED', 'Annulé — retiré de la recherche'],
  ['MATCHED', 'Réservé'],
  ['COMPLETED', 'Terminé'],
] as const)(
  'un trajet %s ne propose plus que la duplication',
  async (statut, texte) => {
    await afficher(statut);
    expect(screen.getByText(texte)).toBeTruthy();
    expect(screen.getByTestId('retours-ligne-dupliquer')).toBeTruthy();
    expect(screen.queryByTestId('retours-ligne-prolonger')).toBeNull();
    expect(screen.queryByTestId('retours-ligne-depublier')).toBeNull();
  },
);
