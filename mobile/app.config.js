// Config Expo dynamique. `app.json` reste la base statique et lisible ; ce
// fichier n'ajoute que ce qui doit venir de l'environnement.
//
// La clé Google Maps Android n'est jamais commitée : elle est lue depuis .env
// (gitignoré). Sans clé, la carte se monte mais rend une tuile grise — c'est
// le symptôme attendu, pas un bug d'intégration.
//
// Rappel : cette clé finit dans l'AndroidManifest de l'APK, donc lisible par
// qui décompile le binaire. La protection réelle se fait côté Google Cloud, en
// restreignant la clé au package `tn.transporti.app` et à l'empreinte SHA-1 du
// certificat de signature.
/* eslint-env node */
// (ce fichier s'exécute dans Node au moment du build, pas dans l'application)
const fs = require('fs');
const path = require('path');

// Fichier Firebase d'Android. Sans lui, un téléphone Android ne peut pas
// obtenir de jeton de notification : aucun push n'arrive, quoi que fasse le
// serveur. Il se télécharge depuis la console Firebase (application Android
// `tn.transporti.app`) et se pose dans `mobile/`. Il ne contient que des
// identifiants publics : il peut être commité.
const FICHIER_FIREBASE = './google-services.json';

// Profils EAS dont le binaire sort de l'équipe : l'APK « pilote » remis aux
// testeurs et le bundle envoyé à Google Play.
const PROFILS_DIFFUSES = ['pilote', 'production'];

/**
 * Refuse de construire un binaire diffusé sans lien de confidentialité.
 *
 * Sans `EXPO_PUBLIC_PRIVACY_URL`, l'application retire d'elle-même le lien du
 * profil et de l'inscription (voir src/core/env.ts) : le build réussit, et
 * c'est Google qui refuse la fiche des jours plus tard. Mieux vaut échouer
 * ici, en une seconde, avec la marche à suivre.
 *
 * Ne lève rien hors de ces profils : en développement et sous Jest,
 * `EAS_BUILD_PROFILE` n'existe pas.
 */
function verifierPagesLegales(profil, urlConfidentialite) {
  if (!PROFILS_DIFFUSES.includes(profil)) return;
  if (/^https:\/\/\S+$/.test(urlConfidentialite ?? '')) return;
  throw new Error(
    `[transporti] Le profil EAS « ${profil} » exige EXPO_PUBLIC_PRIVACY_URL ` +
      '(adresse https de la politique de confidentialité). Ajoutez-la au bloc ' +
      '`env` de ce profil dans mobile/eas.json : sans elle, le lien disparaît ' +
      "de l'application et Google Play refuse la fiche.",
  );
}

module.exports = ({ config }) => {
  verifierPagesLegales(process.env.EAS_BUILD_PROFILE, process.env.EXPO_PUBLIC_PRIVACY_URL);

  const apiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY ?? '';
  // Présent : le build l'embarque. Absent : le build reste valide, l'app
  // fonctionne sans push (même repli que la clé Google Maps).
  const hasFirebaseConfig = fs.existsSync(path.join(__dirname, FICHIER_FIREBASE));

  // Traçabilité du binaire. EAS expose EAS_BUILD_GIT_COMMIT_HASH et
  // EAS_BUILD_PROFILE pendant le build ; GitHub Actions expose GITHUB_SHA.
  // Sans ces valeurs, un rapport de crash ou un bug remonté par un testeur ne
  // désigne aucune version précise — le binaire n'est rattachable à rien.
  const commitSha = (
    process.env.EAS_BUILD_GIT_COMMIT_HASH ??
    process.env.GITHUB_SHA ??
    ''
  ).slice(0, 7);
  const buildProfile = process.env.EAS_BUILD_PROFILE ?? '';

  return {
    ...config,
    android: {
      ...config.android,
      ...(hasFirebaseConfig ? { googleServicesFile: FICHIER_FIREBASE } : {}),
      config: {
        ...config.android?.config,
        googleMaps: { apiKey },
      },
    },
    extra: {
      ...config.extra,
      // Le JS ne peut PAS lire android.config : la config publique servie à
      // l'app l'élague. On expose donc un booléen via `extra`, qui lui est
      // conservé. Un booléen, pas la clé : le JS n'a besoin que de savoir
      // s'il peut monter une carte.
      hasGoogleMapsKey: apiKey.length > 0,
      // Même raison : le JS doit savoir s'il peut demander un jeton de push.
      hasFirebaseConfig,
      commitSha,
      buildProfile,
    },
  };
};

// Exposée pour son test (src/core/appConfig.test.ts).
module.exports.verifierPagesLegales = verifierPagesLegales;
