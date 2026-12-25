import { readFileSync } from 'fs';
import { join } from 'path';
import { colors, motion, radii } from './index';

/**
 * Garde-fou de PARITÉ entre le web et la mobile.
 *
 * Les deux applications partagent une seule charte (docs/DESIGN_SYSTEM.md)
 * mais deux fichiers de jetons : `frontend/tailwind.config.ts` + `globals.css`
 * d'un côté, `mobile/src/shared/theme/` de l'autre. Rien n'empêchait de
 * retoucher une couleur d'un côté seulement. Ce test lit les fichiers du web
 * et tombe dès qu'une valeur commune diverge.
 */
const WEB = join(__dirname, '..', '..', '..', '..', 'frontend');
const tailwind = readFileSync(join(WEB, 'tailwind.config.ts'), 'utf8');
const css = readFileSync(join(WEB, 'app', 'globals.css'), 'utf8');

/** Valeur d'un cran dans une rampe Tailwind, ex. rampe('BLUE_RAMP', 700). */
function rampe(nom: string, cran: number): string {
  const bloc = tailwind.match(new RegExp(String.raw`const ${nom} = \{([\s\S]*?)\} as const`));
  const corps = bloc?.[1];
  if (!corps) throw new Error(`rampe ${nom} introuvable dans tailwind.config.ts`);
  const ligne = corps.match(new RegExp(String.raw`\b${cran}:\s*"(#[0-9A-Fa-f]{6})"`));
  const valeur = ligne?.[1];
  if (!valeur) throw new Error(`cran ${cran} introuvable dans ${nom}`);
  return valeur.toUpperCase();
}

/** Valeur d'une variable CSS de `:root`, ex. variable('--dur-press') → "120ms". */
function variable(nom: string): string {
  const m = css.match(new RegExp(String.raw`${nom}:\s*([^;]+);`));
  const valeur = m?.[1];
  if (!valeur) throw new Error(`variable ${nom} introuvable dans globals.css`);
  return valeur.trim();
}

/** Rayon nommé du web, ex. rayon('card') → 22. */
function rayon(nom: string): number {
  const m = tailwind.match(new RegExp(String.raw`\b${nom}:\s*"(\d+)px"`));
  const valeur = m?.[1];
  if (!valeur) throw new Error(`rayon ${nom} introuvable dans tailwind.config.ts`);
  return Number(valeur);
}

const maj = (hex: string): string => hex.toUpperCase();

describe('parité des jetons web ↔ mobile', () => {
  it('le bleu de marque est le même', () => {
    // La mobile numérote `brand` un cran plus bas que le web (voir colors.ts).
    expect(maj(colors.brand[500])).toBe(rampe('BLUE_RAMP', 600));
    expect(maj(colors.brand[600])).toBe(rampe('BLUE_RAMP', 700));
    expect(maj(colors.brand[800])).toBe(rampe('BLUE_RAMP', 800));
    expect(maj(colors.brand[900])).toBe(rampe('BLUE_RAMP', 900));
  });

  it("l'orange d'action et son encre sont les mêmes", () => {
    expect(maj(colors.cta[500])).toBe(rampe('ORANGE_RAMP', 500));
    expect(maj(colors.cta[600])).toBe(rampe('ORANGE_RAMP', 600));
    expect(maj(colors.onBright)).toBe(variable('--on-bright').toUpperCase());
  });

  it('le vert de valeur est le même', () => {
    expect(maj(colors.green[500])).toBe(rampe('GREEN_RAMP', 500));
    expect(maj(colors.green[300])).toBe(rampe('GREEN_RAMP', 300));
  });

  it('les neutres de la charte sont les mêmes', () => {
    for (const cran of [50, 100, 200, 400, 500, 900] as const) {
      expect(maj(colors.neutral[cran])).toBe(rampe('NEUTRAL_RAMP', cran));
    }
  });

  it('les durées de mouvement sont les mêmes', () => {
    expect(`${motion.press}ms`).toBe(variable('--dur-press'));
    expect(`${motion.focus}ms`).toBe(variable('--dur-focus'));
    expect(`${motion.listItem}ms`).toBe(variable('--dur-enter'));
    expect(`${motion.sheet}ms`).toBe(variable('--dur-sheet'));
    expect(`${motion.exit}ms`).toBe(variable('--dur-exit'));
    expect(`${motion.listStagger}ms`).toBe(variable('--stagger'));
    expect(`${motion.trajet}ms`).toBe(variable('--dur-trajet'));
  });

  it('les rayons des composants sont les mêmes', () => {
    expect(radii.tag).toBe(rayon('tag'));
    expect(radii.chip).toBe(rayon('chip'));
    expect(radii.input).toBe(rayon('field'));
    expect(radii.cta).toBe(rayon('cta'));
    expect(radii.tile).toBe(rayon('tile'));
    expect(radii.card).toBe(rayon('card'));
    expect(radii.glass).toBe(rayon('glass'));
    expect(radii.sheet).toBe(rayon('sheet'));
    expect(radii.header).toBe(rayon('band'));
  });
});
