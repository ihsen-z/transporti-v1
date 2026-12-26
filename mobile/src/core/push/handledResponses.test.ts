import { dejaTraitee, marquerTraitee, oublierReponses } from './handledResponses';

beforeEach(() => oublierReponses());

// Un appui sur une notification ne doit ouvrir son écran qu'une fois, même si
// le hook relit la « dernière réponse » à chaque changement de rôle.
it('reconnaît une réponse déjà suivie, pas une nouvelle', () => {
  expect(dejaTraitee('notif-1')).toBe(false);

  marquerTraitee('notif-1');

  expect(dejaTraitee('notif-1')).toBe(true);
  expect(dejaTraitee('notif-2')).toBe(false);
});
