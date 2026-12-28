import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Une fenêtre passe au-dessus du menu du bas et de la barre d'action.
 *
 * Ces deux barres sont en `z-fixed` (1030). Les fenêtres étaient en `z-50` :
 * sur téléphone, le menu recouvrait leurs boutons et on ne pouvait plus
 * envoyer une demande. Sur ordinateur, sans menu du bas, rien ne se voyait.
 */
const lire = (chemin: string) =>
  readFileSync(
    fileURLToPath(new URL(`../components/${chemin}`, import.meta.url)),
    "utf-8",
  );

describe("couches d'affichage", () => {
  it.each(["ui/Modal.tsx", "ui/ConfirmModal.tsx", "ImageCropper.tsx"])(
    "%s passe au-dessus du menu du bas",
    (fichier) => {
      const source = lire(fichier);
      expect(source).toMatch(/\bz-modal\b/);
      expect(source).not.toMatch(/\bz-(?:50|\[\d+\])/);
    },
  );
});
