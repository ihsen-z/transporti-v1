import { readFileSync } from 'fs';
import { resolve } from 'path';
import ar from '@/core/i18n/locales/ar.json';
import { GOVERNORATES } from '@/features/trips/data/governorates';

// Un push s'affiche application fermée : c'est le serveur qui l'écrit en arabe,
// à partir d'une copie de nos textes. Ce test échoue si les deux divergent.
//
// Pour les réaligner : recopier `notif_texts` de ar.json (et les noms arabes des
// gouvernorats) dans backend/notifications/textes_ar.json, puis copier ce
// fichier vers frontend/lib/i18n/locales/serveur.ar.json (le site).
const lire = (chemin: string) =>
  JSON.parse(readFileSync(resolve(__dirname, '../../../../..', chemin), 'utf-8')) as {
    gouvernorats: Record<string, string>;
    notif_texts: unknown;
  };
const serveur = lire('backend/notifications/textes_ar.json');

it('le site a la même copie que le serveur', () => {
  expect(lire('frontend/lib/i18n/locales/serveur.ar.json')).toEqual(serveur);
});

it('le serveur a les mêmes textes de notification que l’application', () => {
  expect(serveur.notif_texts).toEqual(ar.notif_texts);
});

it('le serveur a les mêmes noms arabes de gouvernorats', () => {
  expect(serveur.gouvernorats).toEqual(
    Object.fromEntries(GOVERNORATES.map((g) => [g.code, g.nameAr])),
  );
});
