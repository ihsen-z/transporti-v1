import type { TFunction } from 'i18next';
import type { LastPositionDto, PositionStateDto } from '../api/dto';
import {
  ageEnMinutes,
  estAncienne,
  fractionDuTrajet,
  minutesAvantNouvelleDemande,
  prochainJalon,
  texteDistance,
  texteFraicheur,
} from './textePosition';

// Un `t` qui rend la clé et ses valeurs : on vérifie le choix de la phrase,
// pas sa traduction.
const t = ((cle: string, valeurs?: Record<string, unknown>) =>
  valeurs ? `${cle}:${JSON.stringify(valeurs)}` : cle) as unknown as TFunction;

const MAINTENANT = new Date('2026-12-24T12:00:00Z').getTime();
const ilYA = (minutes: number) => new Date(MAINTENANT - minutes * 60_000).toISOString();

const position = (partiel: Partial<LastPositionDto> = {}): LastPositionDto => ({
  region: 'Sousse',
  leg: 'TO_DROPOFF',
  remaining_km: 45,
  progress_pct: 50,
  source: 'MANUAL',
  created_at: ilYA(12),
  ...partiel,
});

describe('fraîcheur', () => {
  it("dit « à l'instant » sous une minute", () => {
    expect(texteFraicheur(ilYA(0), MAINTENANT, t)).toBe('position.fresh_now');
  });
  it('compte en minutes puis en heures', () => {
    expect(texteFraicheur(ilYA(12), MAINTENANT, t)).toBe('position.fresh_min:{"n":12}');
    expect(texteFraicheur(ilYA(130), MAINTENANT, t)).toBe('position.fresh_hour:{"n":2}');
  });
  it("ne rend jamais un âge négatif (horloge du téléphone en retard)", () => {
    expect(ageEnMinutes(ilYA(-5), MAINTENANT)).toBe(0);
  });
  it('signale une position ancienne à partir de 45 minutes', () => {
    expect(estAncienne(ilYA(44), MAINTENANT)).toBe(false);
    expect(estAncienne(ilYA(45), MAINTENANT)).toBe(true);
  });
});

describe('distance', () => {
  it("mesure vers l'arrivée une fois chargé", () => {
    expect(texteDistance(position(), t)).toBe('position.far_dropoff:{"km":45}');
  });
  it('mesure vers le chargement avant', () => {
    expect(texteDistance(position({ leg: 'TO_PICKUP', remaining_km: 10 }), t)).toBe(
      'position.far_pickup:{"km":10}',
    );
  });
  it('dit « moins de 5 km » quand le serveur envoie 0', () => {
    expect(texteDistance(position({ remaining_km: 0 }), t)).toBe('position.near_dropoff');
  });
  it('se tait sans distance', () => {
    expect(texteDistance(position({ remaining_km: null }), t)).toBe('');
  });
});

describe('place du camion', () => {
  it('reste au départ tant que rien n’est chargé', () => {
    expect(fractionDuTrajet(position({ leg: 'TO_PICKUP', progress_pct: 0 }))).toBe(0);
    expect(fractionDuTrajet(null)).toBe(0);
  });
  it("suit l'avancement, borné entre 0 et 1", () => {
    expect(fractionDuTrajet(position({ progress_pct: 50 }))).toBe(0.5);
    expect(fractionDuTrajet(position({ progress_pct: 140 }))).toBe(1);
  });
});

describe('nouvelle demande', () => {
  const etat = (next: string | null): PositionStateDto => ({
    last: null,
    request_pending: false,
    requested_at: null,
    next_request_at: next,
  });
  it('est possible sans délai en cours', () => {
    expect(minutesAvantNouvelleDemande(etat(null), MAINTENANT)).toBe(0);
    expect(minutesAvantNouvelleDemande(etat(ilYA(1)), MAINTENANT)).toBe(0);
  });
  it('arrondit le délai restant à la minute supérieure', () => {
    expect(minutesAvantNouvelleDemande(etat(ilYA(-9.5)), MAINTENANT)).toBe(10);
  });
});

describe('prochain jalon', () => {
  it('suit l’ordre arrivé puis chargé', () => {
    expect(prochainJalon([])).toBe('ARRIVED_PICKUP');
    expect(prochainJalon([{ event: 'ARRIVED_PICKUP' }])).toBe('LOADED');
    expect(prochainJalon([{ event: 'ARRIVED_PICKUP' }, { event: 'LOADED' }])).toBeNull();
  });
});
