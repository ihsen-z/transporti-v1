import { describe, expect, it } from "vitest";
import { lireErreurInscription } from "./erreurInscription";

describe("lireErreurInscription", () => {
  it("reconnaît le champ refusé, quel que soit le texte du serveur", () => {
    expect(lireErreurInscription({ email: ["déjà utilisée"] })).toBe("email");
    expect(lireErreurInscription({ phone: ["invalide"] })).toBe("phone");
    expect(lireErreurInscription({ password: ["trop court"] })).toBe(
      "password",
    );
  });

  it("ne montre jamais une réponse inattendue", () => {
    for (const corps of [null, "erreur", { detail: "Too many requests" }]) {
      expect(lireErreurInscription(corps)).toBe("inconnue");
    }
  });
});
