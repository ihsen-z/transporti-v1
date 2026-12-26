/*
 * Échoue si un texte français est écrit en dur dans un écran du site.
 *
 * Un texte affiché doit passer par le dictionnaire (lib/i18n/locales), sinon la
 * personne qui a choisi l'arabe le voit en français. Lancé par `npm run typecheck` (bloquant en CI).
 *
 * Deux règles :
 *  - texte placé directement dans le JSX : refusé, sauf marques et unités ;
 *  - chaîne de caractères : refusée si elle ressemble à du français.
 */
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

/** Pages volontairement en français seulement (voir docs/ROADMAP.md, T5). */
const HORS_PERIMETRE = [
  "app/(admin)/", // administration : équipe francophone
  "components/admin/",
  "app/confidentialite/", // textes juridiques : attendent une validation
  "app/conditions/",
  "components/legal/",
  "app/aide/",
  "app/global-error.tsx", // rendu sans dictionnaire, quand tout a échoué
  "app/layout.tsx", // titres pour les moteurs de recherche, rendus au serveur
  "app/confiance/layout.tsx",
  "app/devenir-transporteur/layout.tsx",
  "components/dev/",
  "hooks/useSocialAuth.ts", // motifs techniques, jamais affichés
  "lib/i18n/", // les dictionnaires eux-mêmes
];

/** Modules sans React qui écrivent le français ET l'arabe côte à côte. */
const BILINGUES = ["lib/format.ts", "lib/imageUtils.ts", "lib/api/client.ts"];

/** Marques, unités et exemples de saisie : identiques dans les deux langues. */
const MOTS_NEUTRES = new Set(
  "SMS Google Facebook TND DT kg km KB GPS TRN Admin Transporti ransporti V1 Français JPEG PNG Max MB".split(
    " ",
  ),
);

const ATTRIBUTS = new Set(
  "placeholder title aria-label alt label message confirmLabel cancelLabel description subtitle text hint".split(
    " ",
  ),
);

const FRANCAIS =
  /[àâçéèêëîïôùûœÀÉÈÊÇ’]|\b(le|la|les|un|une|des|de|du|votre|vos|mon|ma|mes|et|ou|pour|sur|dans|avec|aucun|aucune|voir|nouveau|nouvelle|annuler|retour|chargement|erreur|envoyer|modifier|supprimer|ajouter|profil|trajet|mission|transporteur|prix|vous|est|pas|rechercher|fermer|suivant|adresse|publier|confirmer|accepter|refuser|montant|avis|offres?|tous|toutes|jours|aujourd'hui|demain)\b/i;

/** Codes envoyés au serveur, jamais affichés tels quels (voir `nomVille`). */
const VILLES = new Set(
  ["Béja", "Le Kef", "Gabès", "Médenine", "Kébili"].concat(
    Object.keys(require("../lib/i18n/locales/serveur.ar.json").gouvernorats),
  ),
);

/** Chaînes françaises légitimes, avec leur raison. */
const EXCEPTIONS = new Set([
  "déjà soumis", // cherché dans la réponse du serveur
  "[info masquée]", // remplace un numéro de téléphone dans un message envoyé
  "Capacité non précisée", // enregistré dans l'annonce
  // Types de véhicule enregistrés dans le profil, traduits à l'affichage
  "Camion bache",
  "Camion frigorifique",
]);

const normalise = (s) => s.replace(/&\w+;/g, " ").replace(/\s+/g, " ").trim();

function texteJsxSuspect(texte) {
  const mots = texte.match(/[A-Za-zÀ-ÿ]{2,}/g) ?? [];
  return !texte.includes("@") && mots.some((m) => !MOTS_NEUTRES.has(m));
}

function chaineSuspecte(texte) {
  // Adresse de page, ou identifiant (« retour », « a-decider »...).
  if (/^\//.test(texte) || /^[a-z][a-z0-9_-]*$/.test(texte)) return false;
  // « En cours » : pas d'accent ni de mot repéré, mais une phrase quand même.
  const phrase = /^[A-ZÀ-Ý][a-zà-ÿ]*[ '’][a-zà-ÿ]/.test(texte);
  return (
    (phrase || FRANCAIS.test(texte)) &&
    /[A-Za-zÀ-ÿ]{2,}/.test(texte) &&
    !VILLES.has(texte) &&
    !EXCEPTIONS.has(texte) &&
    !MOTS_NEUTRES.has(texte)
  );
}

/** Une chaîne utilisée comme donnée technique n'est pas du texte affiché. */
function estTechnique(noeud) {
  const parent = noeud.parent;
  if (
    ts.isImportDeclaration(parent) ||
    ts.isLiteralTypeNode(parent) ||
    ts.isExpressionStatement(parent)
  )
    return true;
  // Journaux et erreurs de programmation : lus par l'équipe, pas par le public.
  for (let a = parent; a && !ts.isStatement(a); a = a.parent) {
    if (ts.isCallExpression(a) && /^console\./.test(a.expression.getText()))
      return true;
    if (ts.isNewExpression(a) && /Error$/.test(a.expression.getText()))
      return true;
    if (ts.isJsxAttribute(a))
      return (
        !ATTRIBUTS.has(a.name.getText()) && !/^on[A-Z]/.test(a.name.getText())
      );
  }
  return false;
}

function analyse(fichier) {
  const source = ts.createSourceFile(
    fichier,
    fs.readFileSync(fichier, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    fichier.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const trouves = [];
  const signale = (noeud, texte) => {
    const debut = noeud.getStart();
    const { line } = source.getLineAndCharacterOfPosition(debut);
    trouves.push(`${fichier}:${line + 1}  ${texte.slice(0, 80)}`);
  };
  const visite = (noeud) => {
    if (ts.isJsxText(noeud)) {
      const texte = normalise(noeud.text);
      if (texteJsxSuspect(texte)) signale(noeud, texte);
    } else if (
      ts.isStringLiteral(noeud) ||
      ts.isNoSubstitutionTemplateLiteral(noeud)
    ) {
      const texte = normalise(noeud.text);
      if (chaineSuspecte(texte) && !estTechnique(noeud)) signale(noeud, texte);
    } else if (ts.isTemplateExpression(noeud)) {
      // Seulement les morceaux fixes, pas le code entre ${ }.
      const texte = normalise(
        [noeud.head, ...noeud.templateSpans.map((s) => s.literal)]
          .map((m) => m.text)
          .join(" "),
      );
      if (chaineSuspecte(texte) && !estTechnique(noeud)) signale(noeud, texte);
    }
    ts.forEachChild(noeud, visite);
  };
  visite(source);
  return trouves;
}

function fichiers(dossier) {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = path.posix.join(dossier, e.name);
    if (e.isDirectory()) return fichiers(chemin);
    return /\.tsx?$/.test(chemin) ? [chemin] : [];
  });
}

process.chdir(path.join(__dirname, ".."));
// Les tests unitaires (`*.test.ts`, Vitest) ne sont jamais affichés : leurs
// titres et leurs valeurs attendues sont du français écrit exprès.
const exclu = (f) =>
  /\.test\.tsx?$/.test(f) ||
  BILINGUES.includes(f) ||
  HORS_PERIMETRE.some((p) => f.startsWith(p));
const trouves = ["app", "components", "hooks", "contexts", "lib"]
  .filter((d) => fs.existsSync(d))
  .flatMap(fichiers)
  .filter((f) => !exclu(f))
  .flatMap(analyse);

if (trouves.length > 0) {
  console.error(
    `${trouves.length} texte(s) écrit(s) en dur. Ajoutez-les dans lib/i18n/locales (fr et ar) :\n`,
  );
  console.error(trouves.join("\n"));
  process.exit(1);
}
console.log("Textes du site : aucun texte français écrit en dur.");
