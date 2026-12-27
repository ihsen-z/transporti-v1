// Cellules de CSV sans danger pour un tableur (exports faits dans le navigateur).
//
// Excel et LibreOffice exécutent comme une formule une cellule qui commence
// par = + - @ (ou tabulation, retour chariot). Un nom saisi « =HYPERLINK(...) »
// s'exécuterait à l'ouverture de l'export. Parade de l'OWASP : une apostrophe
// devant. Même règle que le serveur (backend/transporti_core/csv_securise.py).

const DEBUT_DE_FORMULE = /^[=+\-@\t\r]/;

/**
 * Une cellule prête à écrire : neutralisée si c'est un texte piégé, puis mise
 * entre guillemets. Les nombres ne sont pas touchés (un montant négatif reste
 * un montant).
 */
export function csvCell(value: unknown): string {
  const text =
    typeof value === "string" && DEBUT_DE_FORMULE.test(value)
      ? `'${value}`
      : String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

/** Une ligne de CSV à partir de ses cellules. */
export function csvLine(cells: readonly unknown[]): string {
  return cells.map(csvCell).join(",");
}
