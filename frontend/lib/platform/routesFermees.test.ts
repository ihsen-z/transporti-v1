import { describe, expect, it } from "vitest";
import { PLATFORM_CONFIG_DEFAUT, type PlatformConfig } from "./config";
import { ROUTES_FERMEES, destinationSiFermee } from "./routesFermees";

/** Etat de lancement : canal classique et paiement en ligne fermes. */
const TOUT_FERME: PlatformConfig = PLATFORM_CONFIG_DEFAUT;
const TOUT_OUVERT: PlatformConfig = {
  ...PLATFORM_CONFIG_DEFAUT,
  classic_channel_enabled: true,
  online_payment_enabled: true,
};

describe("destinationSiFermee", () => {
  it.each(ROUTES_FERMEES.map((r) => [r.chemin, r.destination] as const))(
    "redirige %s vers %s quand son interrupteur est ferme",
    (chemin, destination) => {
      expect(destinationSiFermee(chemin, "", TOUT_FERME)).toBe(destination);
    },
  );

  it.each(ROUTES_FERMEES.map((r) => r.chemin))(
    "laisse passer %s quand tout est ouvert",
    (chemin) => {
      expect(destinationSiFermee(chemin, "", TOUT_OUVERT)).toBeNull();
    },
  );

  it("ne regarde que l'interrupteur de la route", () => {
    const paiementSeulFerme: PlatformConfig = {
      ...TOUT_OUVERT,
      online_payment_enabled: false,
    };
    expect(destinationSiFermee("/demandes", "", paiementSeulFerme)).toBeNull();
    expect(destinationSiFermee("/admin/payments", "", paiementSeulFerme)).toBe(
      "/admin/dashboard",
    );
  });

  it("recopie l'itineraire deja choisi vers la recherche", () => {
    expect(
      destinationSiFermee(
        "/demandes/nouvelle",
        "?pickup_governorate=Sfax&dropoff_governorate=Tunis",
        TOUT_FERME,
      ),
    ).toBe("/recherche?pickup_governorate=Sfax&dropoff_governorate=Tunis");
  });

  it("accepte la requete sans point d'interrogation", () => {
    expect(
      destinationSiFermee(
        "/demandes/nouvelle",
        "pickup_governorate=Sfax",
        TOUT_FERME,
      ),
    ).toBe("/recherche?pickup_governorate=Sfax");
  });

  it("ne recopie ni les parametres inconnus ni les valeurs vides", () => {
    expect(
      destinationSiFermee(
        "/demandes/nouvelle",
        "?pickup_governorate=&suivi=abc&redirect=https://site-pirate.example",
        TOUT_FERME,
      ),
    ).toBe("/recherche");
  });

  it("ne recopie aucun parametre pour une route qui n'en garde pas", () => {
    expect(
      destinationSiFermee("/demandes", "?pickup_governorate=Sfax", TOUT_FERME),
    ).toBe("/demandes-recues");
  });

  it("encode les valeurs recopiees", () => {
    expect(
      destinationSiFermee(
        "/demandes/nouvelle",
        "?pickup_governorate=Le%20Kef",
        TOUT_FERME,
      ),
    ).toBe("/recherche?pickup_governorate=Le+Kef");
  });

  it("traite la barre finale comme le meme chemin", () => {
    expect(destinationSiFermee("/demandes/", "", TOUT_FERME)).toBe(
      "/demandes-recues",
    );
  });

  // On ferme les entrees, jamais la consultation d'une mission engagee.
  it.each(["/demandes/42", "/recherche", "/", "/mes-offres/42"])(
    "laisse ouvert %s meme quand tout est ferme",
    (chemin) => {
      expect(destinationSiFermee(chemin, "", TOUT_FERME)).toBeNull();
    },
  );
});

describe("ROUTES_FERMEES", () => {
  it("ne redirige jamais vers une route elle-meme fermee", () => {
    // Sinon : une boucle de redirections.
    const fermees = new Set(ROUTES_FERMEES.map((r) => r.chemin));
    for (const route of ROUTES_FERMEES) {
      expect(fermees.has(route.destination)).toBe(false);
    }
  });

  it("ne liste chaque chemin qu'une fois", () => {
    const chemins = ROUTES_FERMEES.map((r) => r.chemin);
    expect(new Set(chemins).size).toBe(chemins.length);
  });
});
