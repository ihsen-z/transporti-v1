/**
 * Destination sure apres une connexion.
 *
 * La page de connexion lit `?redirect=` dans l'URL pour ramener la personne la
 * ou elle allait. Cette valeur vient de l'exterieur : un lien
 * `/login?redirect=https://site-pirate` enverrait la personne sur un autre
 * site juste apres une VRAIE connexion, ce qui rend l'hameconnage credible.
 *
 * Regle : on n'accepte qu'un chemin interne du site. Tout le reste retombe
 * sur la route par defaut fournie par l'appelant (celle du role).
 *
 * Fonction pure, sans `window` : testable sans navigateur
 * (voir e2e/redirection-routage.spec.ts).
 */

/**
 * Origine fictive pour resoudre le chemin. Le domaine `.invalid` est reserve
 * (RFC 2606) : il ne peut correspondre a aucun vrai site. Seule compte la
 * question « la valeur reste-t-elle sur l'origine de depart ? ».
 */
const ORIGINE_DE_CONTROLE = "https://transporti.invalid";

/** Vrai si la chaine contient un caractere de controle (tabulation, saut de ligne, etc.). */
function contientCaractereDeControle(valeur: string): boolean {
  for (let i = 0; i < valeur.length; i += 1) {
    const code = valeur.charCodeAt(i);
    // 0x00-0x1F et 0x7F : les navigateurs en retirent certains en lisant une
    // URL, si bien que "/\t/pirate.tn" deviendrait "//pirate.tn".
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Renvoie le chemin interne normalise, ou `null` si la valeur n'en est pas un.
 *
 * `origine` n'est parametrable que pour les tests.
 */
export function cheminInterne(
  valeur: string | null | undefined,
  origine: string = ORIGINE_DE_CONTROLE,
): string | null {
  if (!valeur) return null;

  // Un chemin interne commence par une seule barre oblique. "//hote" et
  // "/\hote" sont lus par les navigateurs comme une adresse vers un autre site.
  if (!valeur.startsWith("/")) return null;
  if (valeur.startsWith("//") || valeur.startsWith("/\\")) return null;
  if (valeur.includes("\\")) return null;
  if (contientCaractereDeControle(valeur)) return null;

  let url: URL;
  try {
    url = new URL(valeur, origine);
  } catch {
    return null;
  }

  // Ceinture et bretelles : la valeur resolue doit rester sur l'origine.
  if (url.origin !== new URL(origine).origin) return null;

  // La normalisation peut faire apparaitre une double barre en tete
  // ("/..//pirate.tn" devient "//pirate.tn") : on la refuse aussi.
  if (url.pathname.startsWith("//")) return null;

  // On renvoie la forme normalisee, pas la valeur brute : ce qui a ete
  // controle est exactement ce qui sera suivi.
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Destination a suivre apres connexion : le chemin demande s'il est interne,
 * sinon la route par defaut (celle du role, voir `getDefaultRedirect`).
 */
export function destinationApresConnexion(
  demande: string | null | undefined,
  parDefaut: string,
): string {
  return cheminInterne(demande) ?? parDefaut;
}
