import type { ReturnTripDto } from '../api/dto';
import ar from '@/core/i18n/locales/ar.json';
import fr from '@/core/i18n/locales/fr.json';
import { daysUntilExpiry, etatTrajet, publiesDabord } from './etatTrajet';

// Heures locales, sans « Z » : la règle porte sur le jour vu par le lecteur.
const MAINTENANT = new Date('2026-12-15T22:00:00');

function trajet(
  scheduled_time: string,
  status: ReturnTripDto['status'] = 'PUBLISHED',
  id = 1,
): ReturnTripDto {
  return { id, status, scheduled_time } as ReturnTripDto;
}

const HORS_LIGNE = [
  'MATCHED',
  'IN_PROGRESS',
  'COMPLETED',
  'DISPUTED',
  'CANCELLED',
] as const;

describe('etatTrajet', () => {
  it.each(['2026-12-01T08:00:00', '2026-12-16T08:00:00'])(
    'un trajet annulé est annoncé annulé, jamais expiré (départ %s)',
    (date) => {
      expect(etatTrajet(trajet(date, 'CANCELLED'), MAINTENANT).cle).toBe(
        'trips.inventory.status.CANCELLED',
      );
    },
  );

  it.each(HORS_LIGNE)('le statut %s a son texte en français et en arabe', (statut) => {
    expect(fr.trips.inventory.status[statut]).toBeTruthy();
    expect(ar.trips.inventory.status[statut]).toBeTruthy();
  });

  it('compte des jours de calendrier, pas des durées', () => {
    // 10 heures plus tard, mais c'est déjà demain.
    expect(daysUntilExpiry(trajet('2026-12-16T08:00:00'), MAINTENANT)).toBe(1);
    expect(etatTrajet(trajet('2026-12-16T08:00:00'), MAINTENANT).cle).toBe(
      'trips.inventory.expires_tomorrow',
    );
    expect(etatTrajet(trajet('2026-12-15T23:00:00'), MAINTENANT).cle).toBe(
      'trips.inventory.expires_today',
    );
    expect(etatTrajet(trajet('2026-12-20T08:00:00'), MAINTENANT)).toMatchObject({
      cle: 'trips.inventory.expires_in',
      count: 5,
    });
  });

  it('un trajet publié dont la date est passée reste « expiré »', () => {
    expect(etatTrajet(trajet('2026-12-15T08:00:00'), MAINTENANT).cle).toBe(
      'trips.inventory.expired',
    );
  });
});

it('place les trajets publiés en tête sans changer l’ordre des autres', () => {
  const d = '2026-12-20T08:00:00';
  const liste = [
    trajet(d, 'CANCELLED', 1),
    trajet(d, 'PUBLISHED', 2),
    trajet(d, 'COMPLETED', 3),
    trajet(d, 'PUBLISHED', 4),
  ];
  expect(publiesDabord(liste).map((x) => x.id)).toEqual([2, 4, 1, 3]);
});
