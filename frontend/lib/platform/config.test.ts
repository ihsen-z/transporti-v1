import { describe, expect, it } from "vitest";
import {
  PLATFORM_CONFIG_DEFAUT,
  moyenDePaiementParDefaut,
  normaliserPlatformConfig,
} from "./config";

describe("normaliserPlatformConfig", () => {
  it("reprend une reponse complete du serveur", () => {
    expect(
      normaliserPlatformConfig({
        cod_max_amount: 500,
        commission_debt_limit: 80,
        online_payment_enabled: true,
        classic_channel_enabled: true,
      }),
    ).toEqual({
      cod_max_amount: 500,
      commission_debt_limit: 80,
      online_payment_enabled: true,
      classic_channel_enabled: true,
    });
  });

  // Serveur injoignable ou reponse illisible : tout reste ferme.
  it.each([null, undefined, "erreur", 42])(
    "retombe sur les valeurs par defaut pour %s",
    (brut) => {
      expect(normaliserPlatformConfig(brut)).toEqual(PLATFORM_CONFIG_DEFAUT);
    },
  );

  it("laisse un interrupteur ferme quand le serveur ne le renvoie pas", () => {
    const config = normaliserPlatformConfig({ online_payment_enabled: true });
    expect(config.online_payment_enabled).toBe(true);
    expect(config.classic_channel_enabled).toBe(false);
  });

  it("n'ouvre un interrupteur que sur un vrai true", () => {
    const config = normaliserPlatformConfig({
      online_payment_enabled: "true",
      classic_channel_enabled: 1,
    });
    expect(config.online_payment_enabled).toBe(false);
    expect(config.classic_channel_enabled).toBe(false);
  });

  it("remplace un plafond qui n'est pas un nombre fini", () => {
    const config = normaliserPlatformConfig({
      cod_max_amount: "300.00",
      commission_debt_limit: Number.NaN,
    });
    expect(config.cod_max_amount).toBe(PLATFORM_CONFIG_DEFAUT.cod_max_amount);
    expect(config.commission_debt_limit).toBe(
      PLATFORM_CONFIG_DEFAUT.commission_debt_limit,
    );
  });
});

describe("moyenDePaiementParDefaut", () => {
  it("propose le paiement en ligne quand il est ouvert", () => {
    expect(
      moyenDePaiementParDefaut({
        ...PLATFORM_CONFIG_DEFAUT,
        online_payment_enabled: true,
      }),
    ).toBe("DIGITAL");
  });

  it("propose les especes sinon", () => {
    expect(moyenDePaiementParDefaut(PLATFORM_CONFIG_DEFAUT)).toBe("COD");
  });
});
