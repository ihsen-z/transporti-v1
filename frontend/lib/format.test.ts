import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pourcentage, TAUX_COMMISSION_AFFICHES } from "./commissions";
import {
  formatAmountCompact,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatTimeAgo,
  formatTimeAgoShort,
} from "./format";

/**
 * Intl separe les milliers par une espace insecable, dont le code exact
 * depend de la version d'ICU embarquee par Node. On compare le contenu, pas
 * la sorte d'espace.
 */
const espacesSimples = (texte: string): string => texte.replace(/\s/g, " ");

describe("formatCurrency", () => {
  it("affiche toujours deux decimales et la devise", () => {
    expect(espacesSimples(formatCurrency(85, "fr"))).toBe("85,00 TND");
    expect(espacesSimples(formatCurrency(85.5, "fr"))).toBe("85,50 TND");
  });

  it("separe les milliers", () => {
    expect(espacesSimples(formatCurrency(1234.5, "fr"))).toBe("1 234,50 TND");
  });

  it("arrondit au millime superflu", () => {
    expect(espacesSimples(formatCurrency(10.129, "fr"))).toBe("10,13 TND");
  });

  it("garde le signe d'un montant negatif", () => {
    expect(formatCurrency(-12.5, "fr")).toMatch(/^[-−]12,50/);
  });

  it("garde des chiffres latins en arabe, avec la devise arabe", () => {
    const montant = formatCurrency(1234.5, "ar");
    expect(montant.endsWith(" د.ت")).toBe(true);
    // Aucun chiffre arabe-indien : en Tunisie on ecrit 1234, pas ١٢٣٤.
    expect(montant).not.toMatch(/[\u0660-\u0669]/);
    expect(montant.replace(/\D/g, "")).toBe("123450");
  });
});

describe("formatAmountCompact", () => {
  it("retire les centimes d'un montant rond", () => {
    expect(formatAmountCompact(100, "fr")).toBe("100");
    expect(espacesSimples(formatAmountCompact(1200, "fr"))).toBe("1 200");
  });

  it("garde deux decimales des qu'il y a des centimes", () => {
    expect(formatAmountCompact(99.5, "fr")).toBe("99,50");
  });

  it("n'ajoute pas la devise", () => {
    expect(formatAmountCompact(100, "ar")).toBe("100");
  });
});

describe("pourcentage", () => {
  it("ecrit un taux en pour cent entier", () => {
    expect(espacesSimples(pourcentage(0.08))).toBe("8 %");
    expect(espacesSimples(pourcentage(0.125))).toBe("13 %");
  });

  it("annonce le taux incitatif du trajet retour sous celui d'un transport", () => {
    expect(TAUX_COMMISSION_AFFICHES.RETURN_TRIP).toBeLessThan(
      TAUX_COMMISSION_AFFICHES.TRANSPORT,
    );
  });
});

describe("formatDate et formatDateTime", () => {
  // Midi UTC : le jour affiche est le 25 quel que soit le fuseau de la machine.
  const NOEL = "2026-12-25T12:00:00Z";

  it("ecrit le jour, le mois abrege et l'annee en francais", () => {
    const date = formatDate(NOEL, "fr");
    expect(date).toMatch(/^25 /);
    expect(date).toMatch(/d[ée]c/i);
    expect(date).toMatch(/2026$/);
  });

  it("garde des chiffres latins en arabe", () => {
    const date = formatDate(NOEL, "ar");
    expect(date).toContain("25");
    expect(date).toContain("2026");
    expect(date).not.toMatch(/[\u0660-\u0669]/);
  });

  it("respecte les options demandees", () => {
    expect(formatDate(NOEL, "fr", { year: "numeric" })).toBe("2026");
  });

  it("affiche l'heure sur 24 heures, jamais AM ou PM", () => {
    // 15 h 30 heure locale : une horloge de 12 heures ecrirait « 03:30 PM ».
    const apresMidi = new Date(2026, 11, 25, 15, 30).toISOString();
    for (const locale of ["fr", "ar"] as const) {
      const texte = formatDateTime(apresMidi, locale);
      // « 15:30 » suffit a prouver l'horloge de 24 heures (sinon : 03:30).
      expect(texte).toContain("15:30");
      expect(texte).not.toMatch(/AM|PM/i);
    }
  });
});

describe("formatTimeAgo et formatTimeAgoShort", () => {
  const MAINTENANT = new Date("2026-12-25T12:00:00Z");
  /** Date ISO situee `secondes` avant l'instant fige. */
  const ilYA = (secondes: number): string =>
    new Date(MAINTENANT.getTime() - secondes * 1000).toISOString();

  beforeEach(() => {
    // Horloge figee : sans elle le resultat dependrait de l'heure du test.
    vi.useFakeTimers();
    vi.setSystemTime(MAINTENANT);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    [30, "À l'instant"],
    [59, "À l'instant"],
    [60, "Il y a 1 min"],
    [59 * 60, "Il y a 59 min"],
    [60 * 60, "Il y a 1h"],
    [23 * 3600, "Il y a 23h"],
    [24 * 3600, "Il y a 1j"],
    [6 * 86400, "Il y a 6j"],
  ])("formatTimeAgo : %i secondes -> %s", (secondes, attendu) => {
    expect(formatTimeAgo(ilYA(secondes), "fr")).toBe(attendu);
  });

  it("passe a la date apres une semaine", () => {
    const texte = formatTimeAgo(ilYA(8 * 86400), "fr");
    expect(texte).toMatch(/^17 d[ée]c/i);
  });

  it.each([
    [10, "À l'instant"],
    [5 * 60, "5min"],
    [3 * 3600, "3h"],
    [2 * 86400, "2j"],
    [40 * 86400, "40j"],
  ])("formatTimeAgoShort : %i secondes -> %s", (secondes, attendu) => {
    expect(formatTimeAgoShort(ilYA(secondes), "fr")).toBe(attendu);
  });

  it("parle derja en arabe", () => {
    expect(formatTimeAgo(ilYA(10), "ar")).toBe("توّا");
    expect(formatTimeAgo(ilYA(120), "ar")).toBe("عندها 2 دقيقة");
  });

  it("une date dans le futur ne donne pas de duree negative", () => {
    // Horloge du poste en retard sur le serveur : on reste sur « a l'instant ».
    expect(formatTimeAgo(ilYA(-90), "fr")).toBe("À l'instant");
    expect(formatTimeAgoShort(ilYA(-90), "fr")).toBe("À l'instant");
  });
});
