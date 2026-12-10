// Sens de lecture d'une phrase mixte.
//
// Android choisit le sens d'un paragraphe d'après sa PREMIÈRE lettre. Une
// phrase arabe qui commence par un prénom latin (« Leila يعرض 170 د.ت. »)
// était donc posée de gauche à droite : le prénom à gauche, le point final en
// tête (recette du 09/12). Une marque droite-à-gauche invisible (U+200F) en
// début de ligne rétablit le sens de la phrase.

const LETTRE_ARABE = /[\u0600-\u06FF]/;
const COMMENCE_EN_LATIN = /^[^\p{L}]*[A-Za-zÀ-ÿ]/u;
const DROITE_A_GAUCHE = '\u200F';

/** Ancre à droite chaque ligne arabe qui commence par des lettres latines. */
export function ancrerSensLecture(texte: string): string {
  return texte
    .split('\n')
    .map((ligne) =>
      LETTRE_ARABE.test(ligne) && COMMENCE_EN_LATIN.test(ligne)
        ? `${DROITE_A_GAUCHE}${ligne}`
        : ligne,
    )
    .join('\n');
}

/**
 * Isole un fragment écrit dans une autre écriture (un nom de véhicule en
 * français dans une ligne arabe). Sans isolat, le nombre qui suit se colle au
 * fragment latin et se sépare de son unité : « Utilitaire 3,5 t · 1200 » puis
 * « كغ » de l'autre côté.
 */
export function isolerFragment(texte: string): string {
  return `⁨${texte}⁩`;
}
