import { colors } from './colors';

/**
 * Garde-fou de contraste (lot 4, tâche 4.6).
 *
 * La recette du 03/09 a mesuré cinq combinaisons sous le seuil AA de WCAG 2.1,
 * et c'étaient exactement les blocs qui portent la promesse commerciale :
 * l'amorce de retour à vide, l'économie estimée, les km valorisés, l'alerte
 * d'expiration et l'action destructive de l'inventaire.
 *
 * Le défaut n'était pas une faute de goût mais une régression invisible : rien
 * ne la signalait. Ce test la rend visible en CI, pour que la prochaine
 * couleur ajoutée à la charte se heurte à une suite rouge plutôt qu'à une
 * campagne de recette six semaines plus tard.
 */

// Luminance relative WCAG 2.1, §Relative luminance.
function canal(hex: string, position: number): number {
  const brut = parseInt(hex.slice(position, position + 2), 16) / 255;
  return brut <= 0.03928 ? brut / 12.92 : ((brut + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  return (
    0.2126 * canal(hex, 1) + 0.7152 * canal(hex, 3) + 0.0722 * canal(hex, 5)
  );
}

function contraste(avant: string, arriere: string): number {
  const a = luminance(avant);
  const b = luminance(arriere);
  const [haut, bas] = a > b ? [a, b] : [b, a];
  return (haut + 0.05) / (bas + 0.05);
}

/** Seuil AA pour du texte sous 18 px — la taille de tous les cas ci-dessous. */
const AA = 4.5;

describe('contraste des couleurs de texte', () => {
  // Chaque ligne cite l'écran et le ratio mesuré AVANT correction, pour que la
  // raison d'être du token reste lisible dans le test.
  const CAS: readonly [string, string, string][] = [
    ['économie estimée (TripResultCard, 13 px) — était 3,60', colors.text.green, colors.green[50]],
    ['km à vide valorisés (ReturnsHubSection, 13 px) — était 3,60', colors.text.green, colors.green[50]],
    ['message de succès (13-17 px sur blanc)', colors.text.green, colors.neutral[0]],
    ['amorce de retour à vide (ReturnPromptBanner, 13 px) — était 3,35', colors.text.cta, colors.cta[50]],
    ['expiration urgente (ReturnTripRow, 13 px) — était 2,15', colors.text.warning, colors.neutral[0]],
    ['« Expiré », « Dépublier » (13-14 px) — était 3,76', colors.text.error, colors.neutral[0]],
    ['erreur sur fond d écran (13 px)', colors.text.error, colors.neutral[50]],
    ['libellé d onglet inactif (FloatingTabBar, 10 px) — était 2,54', colors.neutral[500], colors.neutral[0]],
    ['texte doux, métadonnées', colors.neutral[500], colors.neutral[0]],
    ['encre principale', colors.neutral[900], colors.neutral[50]],
    ['lien de marque', colors.brand[600], colors.neutral[0]],
    // Signalé par la charte elle-même (§9) : #CBD9F5 sur #2563B3 ne vaut que
    // 4,21:1. `text.onBlue` est sa correction. Le milieu du dégradé est le
    // point le plus CLAIR donc le pire cas ; les deux autres stops sont plus
    // sombres, donc couverts d'office.
    ['texte sur bleu (14,5 px, milieu du dégradé)', colors.text.onBlue, colors.brand[500]],
    ['erreur de formulaire sur bleu (12,5 px)', colors.text.errorOnBlue, colors.brand[500]],
    ['message de succès sur bleu (15 px)', colors.text.greenOnBlue, colors.brand[500]],
  ];

  it.each(CAS)('%s atteint AA', (_nom, avant, arriere) => {
    expect(contraste(avant, arriere)).toBeGreaterThanOrEqual(AA);
  });

  it('le blanc sur le bleu de marque reste lisible', () => {
    // Hero, en-têtes, bouton `primary` : le bleu royal est très au-dessus.
    expect(contraste(colors.neutral[0], colors.brand[600])).toBeGreaterThanOrEqual(AA);
    expect(contraste(colors.neutral[0], colors.brand[900])).toBeGreaterThanOrEqual(AA);
  });

  /**
   * Arbitrage rendu le 09/12/2026 : le texte posé sur l'orange du CTA et sur
   * le vert de valeur est l'encre `onBright`, jamais le blanc (2,80:1 et
   * 2,94:1 mesurés). L'orange et le vert, eux, ne changent pas.
   */
  it('l encre onBright est lisible sur l orange et sur le vert', () => {
    expect(contraste(colors.onBright, colors.cta[500])).toBeGreaterThanOrEqual(AA);
    expect(contraste(colors.onBright, colors.cta[600])).toBeGreaterThanOrEqual(AA);
    expect(contraste(colors.onBright, colors.green[500])).toBeGreaterThanOrEqual(AA);
    expect(contraste(colors.onBright, colors.green[600])).toBeGreaterThanOrEqual(AA);
    // Le blanc y reste interdit : ce test tombe si l'une des deux couleurs
    // est un jour assez foncée pour le permettre, et la règle sera à revoir.
    expect(contraste(colors.neutral[0], colors.cta[500])).toBeLessThan(AA);
  });


  it("les variantes texte gardent la teinte de leur couleur d'origine", () => {
    // Ce qui autorise à dire que l'identité de la charte ne change pas : même
    // canal dominant, simplement plus foncé. Un token « corrigé » vers une
    // autre teinte serait un changement de charte déguisé en accessibilité.
    const dominant = (hex: string): number => {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return [r, g, b].indexOf(Math.max(r, g, b));
    };
    expect(dominant(colors.text.green)).toBe(dominant(colors.green[700]));
    expect(dominant(colors.text.cta)).toBe(dominant(colors.cta[600]));
    expect(dominant(colors.text.warning)).toBe(dominant(colors.warning));
    expect(dominant(colors.text.error)).toBe(dominant(colors.error));

    const plusFonce = (a: string, b: string) => luminance(a) < luminance(b);
    expect(plusFonce(colors.text.green, colors.green[700])).toBe(true);
    expect(plusFonce(colors.text.cta, colors.cta[600])).toBe(true);
    expect(plusFonce(colors.text.warning, colors.warning)).toBe(true);
    expect(plusFonce(colors.text.error, colors.error)).toBe(true);
  });
});
