import { describe, expect, it } from "vitest";
import { decideSessionApresEchec } from "./sessionDecision";

// Deux onglets partagent le localStorage. Quand le rafraichissement d'un
// onglet echoue, il faut savoir si l'autre onglet a deja renouvele les jetons.

describe("decideSessionApresEchec", () => {
  it("garde la session quand un autre onglet a renouvele les jetons", () => {
    expect(
      decideSessionApresEchec("refresh-1", "refresh-2", "access-2"),
    ).toEqual({
      morte: false,
      jetons: { access: "access-2", refresh: "refresh-2" },
    });
  });

  it("declare la session morte quand le refresh token n'a pas change", () => {
    expect(
      decideSessionApresEchec("refresh-1", "refresh-1", "access-1"),
    ).toEqual({ morte: true });
  });

  it("declare la session morte quand les jetons ont ete effaces", () => {
    // Deconnexion dans un autre onglet : plus rien dans le stockage.
    expect(decideSessionApresEchec("refresh-1", null, null)).toEqual({
      morte: true,
    });
  });

  it("declare la session morte sans access token, meme avec un nouveau refresh", () => {
    // Un refresh seul ne permet aucun appel : on ne rend pas de jetons a moitie.
    expect(decideSessionApresEchec("refresh-1", "refresh-2", null)).toEqual({
      morte: true,
    });
  });

  it("declare la session morte quand seul l'access token reste", () => {
    expect(decideSessionApresEchec("refresh-1", null, "access-2")).toEqual({
      morte: true,
    });
  });

  it("ne renvoie jamais le refresh token de depart, deja revoque", () => {
    const decision = decideSessionApresEchec(
      "refresh-1",
      "refresh-2",
      "access-2",
    );
    expect(decision.morte).toBe(false);
    if (!decision.morte) {
      expect(decision.jetons.refresh).not.toBe("refresh-1");
    }
  });
});
