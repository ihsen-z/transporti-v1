import { describe, expect, it } from "vitest";
import { csvCell, csvLine } from "./csv";

describe("csvCell", () => {
  it("met un texte ordinaire entre guillemets", () => {
    expect(csvCell("Leila Ben Amor")).toBe('"Leila Ben Amor"');
  });

  // Un tableur exécute comme une formule une cellule qui commence ainsi.
  it.each([
    ["=", '=HYPERLINK("http://pirate.example")'],
    ["+", "+33612345678"],
    ["-", "-2+3"],
    ["@", "@SUM(A1:A9)"],
    ["tabulation", "\t=1+1"],
    ["retour chariot", "\r=1+1"],
  ])("neutralise un texte qui commence par %s", (_nom, valeur) => {
    const cellule = csvCell(valeur);
    expect(cellule.startsWith("\"'")).toBe(true);
    // Le texte d'origine reste lisible derriere l'apostrophe.
    expect(cellule).toBe(`"'${valeur.replace(/"/g, '""')}"`);
  });

  it("ne touche pas un caractere dangereux place plus loin", () => {
    expect(csvCell("a=b")).toBe('"a=b"');
    expect(csvCell("contact@exemple.tn")).toBe('"contact@exemple.tn"');
  });

  it("laisse un nombre negatif tel quel : un montant reste un montant", () => {
    expect(csvCell(-12.5)).toBe('"-12.5"');
    expect(csvCell(0)).toBe('"0"');
  });

  it("double les guillemets", () => {
    expect(csvCell('Camion "Le Rapide"')).toBe('"Camion ""Le Rapide"""');
  });

  it("garde virgules et sauts de ligne dans une seule cellule", () => {
    expect(csvCell("Sfax, Tunisie\nRoute 2")).toBe('"Sfax, Tunisie\nRoute 2"');
  });

  it("rend une cellule vide pour null et undefined", () => {
    expect(csvCell(null)).toBe('""');
    expect(csvCell(undefined)).toBe('""');
  });

  it("ecrit les booleens en clair", () => {
    expect(csvCell(true)).toBe('"true"');
  });
});

describe("csvLine", () => {
  it("joint les cellules par des virgules, chacune protegee", () => {
    expect(csvLine(["Nom", 120, "=1+1", null])).toBe('"Nom","120","\'=1+1",""');
  });

  it("rend une ligne vide pour aucune cellule", () => {
    expect(csvLine([])).toBe("");
  });
});
