import { describe, expect, it } from "vitest";
import { cheminInterne, destinationApresConnexion } from "./redirection";

// Mêmes cas que e2e/redirection-routage.spec.ts, mais sans serveur Next.js :
// la garde contre la redirection ouverte se vérifie en moins d'une seconde.

const PAR_DEFAUT = "/dashboard";

/** Chemins internes : suivis tels quels. */
const ACCEPTES: ReadonlyArray<string> = [
  "/recherche",
  "/retours/nouveau",
  "/demandes/nouvelle?return_trip=true",
  "/trajets/42#offres",
  "/demandes?depuis=Tunis&vers=Sfax",
];

/** Tout le reste retombe sur la route par défaut du rôle. */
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
  ["caractere DEL", "/recherche\u007f"],
  ["double barre apres normalisation", "/..//site-pirate.example"],
  ["double barre apres normalisation (2)", "/a/../..//site-pirate.example"],
  ["chaine vide", ""],
  ["espace en tete", " /recherche"],
];

describe("destinationApresConnexion", () => {
  it.each(ACCEPTES)("suit le chemin interne %s", (chemin) => {
    expect(destinationApresConnexion(chemin, PAR_DEFAUT)).toBe(chemin);
  });

  it.each(REFUSES)("refuse : %s", (_nom, valeur) => {
    expect(cheminInterne(valeur)).toBeNull();
    expect(destinationApresConnexion(valeur, PAR_DEFAUT)).toBe(PAR_DEFAUT);
  });

  it("sans parametre : route par defaut", () => {
    expect(destinationApresConnexion(null, PAR_DEFAUT)).toBe(PAR_DEFAUT);
    expect(destinationApresConnexion(undefined, PAR_DEFAUT)).toBe(PAR_DEFAUT);
  });
});

describe("cheminInterne", () => {
  it("renvoie la forme normalisee, celle qui a ete controlee", () => {
    expect(cheminInterne("/a/../recherche")).toBe("/recherche");
  });

  it("garde la requete et le fragment", () => {
    expect(cheminInterne("/trajets/42?onglet=offres#haut")).toBe(
      "/trajets/42?onglet=offres#haut",
    );
  });

  it("ne sort jamais de l'origine, meme avec une arobase", () => {
    // « /@site-pirate.example » reste un chemin du site, pas un autre hote.
    expect(cheminInterne("/@site-pirate.example")).toBe(
      "/@site-pirate.example",
    );
  });
});
