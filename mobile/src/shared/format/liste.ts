import i18next from 'i18next';

// Énumération lisible dans la langue de l'écran.
//
// Recette du 09/12 : « أريانة, بن عروس, منوبة » — des noms arabes séparés par
// une virgule latine. L'arabe a sa propre virgule, « ، ». Un seul endroit pour
// la choisir, plutôt qu'un `join(', ')` par écran.

/** Séparateur d'énumération : « ، » en arabe, « , » ailleurs. */
export function separateurListe(langue: string = i18next.language): string {
  return langue.startsWith('ar') ? '، ' : ', ';
}

/** Joint des éléments déjà traduits : « A, B, C » ou « أ، ب، ج ». */
export function joindreListe(elements: string[], langue: string = i18next.language): string {
  return elements.join(separateurListe(langue));
}
