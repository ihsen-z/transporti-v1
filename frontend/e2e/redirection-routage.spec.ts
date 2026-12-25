import { test, expect } from "@playwright/test";
import {
  cheminInterne,
  destinationApresConnexion,
} from "../lib/routes/redirection";

/**
 * Deux gardes de securite issues de l'audit du 25/12/2026.
 *
 * Projet `routage` : aucun navigateur, aucun backend. Le premier bloc teste
 * une fonction pure et n'a meme pas besoin du serveur Next.js ; le second
 * interroge le serveur Next.js, comme routage.spec.ts.
 */

const PAR_DEFAUT = "/dashboard";

/** Chemins internes : suivis tels quels. */
const ACCEPTES: ReadonlyArray<string> = [
  "/recherche",
  "/retours/nouveau",
  "/demandes/nouvelle?return_trip=true",
  "/trajets/42#offres",
  "/demandes?depuis=Tunis&vers=Sfax",
];

/** Tout le reste retombe sur la route par defaut du role. */
const REFUSES: ReadonlyArray<readonly [string, string]> = [
  ["adresse absolue", "https://site-pirate.example"],
  ["adresse absolue en http", "http://site-pirate.example/login"],
  ["protocole relatif", "//site-pirate.example"],
  ["barre oblique inversee", "/\\site-pirate.example"],
  ["barre inversee plus loin", "/a\\..\\site-pirate.example"],
  ["javascript:", "javascript:alert(1)"],
  ["data:", "data:text/html,<script>alert(1)</script>"],
  ["chemin relatif sans barre", "recherche"],
  ["tabulation avalee par le navigateur", "/\t/site-pirate.example"],
  ["saut de ligne", "/\n/site-pirate.example"],
  ["caractere nul", "/recherche\u0000"],
  ["double barre apres normalisation", "/..//site-pirate.example"],
  ["double barre apres normalisation (2)", "/a/../..//site-pirate.example"],
  ["chaine vide", ""],
  ["espace en tete", " /recherche"],
];

test.describe("Redirection apres connexion — chemin interne seulement", () => {
  for (const chemin of ACCEPTES) {
    test(`suit ${chemin}`, () => {
      expect(destinationApresConnexion(chemin, PAR_DEFAUT)).toBe(chemin);
    });
  }

  for (const [nom, valeur] of REFUSES) {
    test(`refuse : ${nom}`, () => {
      expect(cheminInterne(valeur)).toBeNull();
      expect(destinationApresConnexion(valeur, PAR_DEFAUT)).toBe(PAR_DEFAUT);
    });
  }

  test("absence de parametre : route par defaut", () => {
    expect(destinationApresConnexion(null, PAR_DEFAUT)).toBe(PAR_DEFAUT);
    expect(destinationApresConnexion(undefined, PAR_DEFAUT)).toBe(PAR_DEFAUT);
  });

  test("renvoie la forme normalisee, celle qui a ete controlee", () => {
    expect(cheminInterne("/a/../recherche")).toBe("/recherche");
  });
});

/** En-tetes attendus sur toute reponse du site (securityHeaders.mjs). */
const EN_TETES: ReadonlyArray<readonly [string, string]> = [
  ["strict-transport-security", "max-age=63072000; includeSubDomains"],
  ["x-frame-options", "DENY"],
  ["x-content-type-options", "nosniff"],
  ["referrer-policy", "strict-origin-when-cross-origin"],
  ["permissions-policy", "camera=(self), microphone=(), geolocation=(self)"],
  [
    "content-security-policy",
    "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  ],
];

test.describe("En-tetes de securite", () => {
  for (const route of ["/", "/login"]) {
    test(`${route} porte les en-tetes de securite`, async ({ request }) => {
      const reponse = await request.get(route);
      const recus = reponse.headers();

      for (const [nom, valeur] of EN_TETES) {
        expect(recus[nom], `en-tete ${nom}`).toBe(valeur);
      }

      // La politique complete est seulement observee, tant que la console
      // n'a pas ete verifiee en production.
      expect(recus["content-security-policy-report-only"]).toContain(
        "default-src 'self'",
      );
      expect(recus["x-powered-by"], "x-powered-by doit etre absent").toBe(
        undefined,
      );
    });
  }
});
