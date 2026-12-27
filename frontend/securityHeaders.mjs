/**
 * En-tetes de securite du site, poses par next.config.mjs sur toutes les routes.
 *
 * Pourquoi : les jetons de session vivent dans `localStorage`. Un script
 * injecte ou une page qui encadre le site dans une iframe suffirait a les
 * voler ou a pieger un clic. Ces en-tetes ferment ces portes.
 *
 * Deux politiques de contenu (CSP) cohabitent, a dessein :
 *  - APPLIQUEE : quatre directives qui ne peuvent rien casser ;
 *  - OBSERVEE (Report-Only) : la politique complete. Elle ne bloque rien, elle
 *    ecrit les ecarts dans la console du navigateur. Elle passera en mode
 *    applique une fois la console verifiee en production (connexion Google et
 *    Facebook, photos, position).
 */

const EN_PRODUCTION = process.env.NODE_ENV === "production";

/** Origine de l'API. Meme regle de repli que lib/config.ts. */
function origineApi() {
  const adresse =
    process.env.NEXT_PUBLIC_API_URL ||
    (EN_PRODUCTION
      ? "https://transporti-v1.onrender.com"
      : "http://localhost:8000");
  try {
    return new URL(adresse).origin;
  } catch {
    // Variable mal ecrite : on ne casse pas le build pour un en-tete observe.
    return "";
  }
}

const API = origineApi();

/** Politique appliquee : aucune de ces directives ne depend d'un service tiers. */
const CSP_APPLIQUEE = [
  "frame-ancestors 'none'", // personne n'encadre le site (detournement de clic)
  "base-uri 'self'", // pas de <base> injectee qui detournerait les liens relatifs
  "form-action 'self'", // aucun formulaire du site n'envoie vers un autre domaine
  "object-src 'none'", // ni <object> ni <embed>
].join("; ");

/** Politique complete, observee seulement. Chaque source est justifiee par le code. */
const CSP_OBSERVEE = [
  ["default-src", "'self'"],
  [
    "script-src",
    "'self'",
    // Script en ligne anti-flash de app/layout.tsx (langue lue avant
    // l'hydratation) et scripts en ligne de Next.js (App Router, sans nonce).
    "'unsafe-inline'",
    // Rechargement a chaud de `next dev` uniquement.
    ...(EN_PRODUCTION ? [] : ["'unsafe-eval'"]),
    "https://accounts.google.com", // connexion Google : /gsi/client (hooks/useSocialAuth.ts)
    "https://connect.facebook.net", // connexion Facebook : sdk.js (hooks/useSocialAuth.ts)
  ],
  [
    "style-src",
    "'self'",
    "'unsafe-inline'", // styles en ligne de Next.js, de recharts et des attributs style
    "https://accounts.google.com", // feuille de style de la fenetre Google (/gsi/style)
  ],
  [
    "img-src",
    "'self'", // images du site et /_next/image
    "data:", // fleches des listes deroulantes (globals.css, components/ui/Input.tsx)
    "blob:", // apercu d'une photo choisie avant envoi (lib/imageUtils.ts, profil)
    API, // photos de chargement servies par /media/ du serveur
    "https://*.backblazeb2.com", // avatars et pieces, liens signes Backblaze B2
    "https://*.googleusercontent.com", // photo de profil reprise d'un compte Google
    "https://*.fbsbx.com", // photo de profil reprise d'un compte Facebook
    "https://*.fbcdn.net", // idem (serveurs d'images de Facebook)
  ],
  ["font-src", "'self'"], // polices servies depuis app/fonts, rien chez Google Fonts
  [
    "connect-src",
    "'self'",
    API, // toutes les requetes de lib/api
    "https://nominatim.openstreetmap.org", // adresse depuis la position (components/jobs/LocationPicker.tsx)
    "https://accounts.google.com", // echanges du SDK Google
    "https://www.facebook.com", // echanges du SDK Facebook
    "https://graph.facebook.com", // idem
  ],
  [
    "frame-src",
    "https://accounts.google.com", // cadre de la connexion Google
    "https://www.facebook.com", // cadres du SDK Facebook
    "https://web.facebook.com", // idem (variante regionale)
  ],
  ["media-src", "'self'", "blob:"], // apercu de l'appareil photo (components/jobs/PhotoUploader.tsx)
  ["object-src", "'none'"],
  ["base-uri", "'self'"],
  ["form-action", "'self'"],
  ["frame-ancestors", "'none'"],
]
  // `filter(Boolean)` retire l'origine de l'API si elle n'a pas pu etre lue.
  .map((directive) => directive.filter(Boolean).join(" "))
  .join("; ");

/** Liste prete pour `headers()` de next.config.mjs. */
export const EN_TETES_DE_SECURITE = [
  // Deux ans en HTTPS, sous-domaines compris. Pas de `preload` : l'inscription
  // sur la liste des navigateurs est quasi irreversible, a decider a part.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  // Doublon de frame-ancestors pour les navigateurs anciens.
  { key: "X-Frame-Options", value: "DENY" },
  // Le navigateur ne devine pas le type d'un fichier (photo envoyee = photo).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Vers un autre site, on ne transmet que le domaine, jamais le chemin.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Micro coupe. Appareil photo et position reserves au site lui-meme :
  // photos de chargement (PhotoUploader) et selecteur de lieu (LocationPicker).
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(self)",
  },
  { key: "Content-Security-Policy", value: CSP_APPLIQUEE },
  { key: "Content-Security-Policy-Report-Only", value: CSP_OBSERVEE },
];
