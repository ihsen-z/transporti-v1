import { isAmount, normalizeAmount, parseAmount } from './amount';

describe('parseAmount', () => {
  it('lit un entier et un décimal à point', () => {
    expect(parseAmount('120')).toBe(120);
    expect(parseAmount('268.83')).toBe(268.83);
  });

  it('accepte la virgule du pavé numérique français', () => {
    expect(parseAmount('268,83')).toBe(268.83);
  });

  it("ignore les espaces laissées par le clavier", () => {
    expect(parseAmount(' 120 ')).toBe(120);
    expect(normalizeAmount('1 200,5')).toBe('1200.5');
  });

  it('refuse le vide, les lettres et trois décimales', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('cher')).toBeNull();
    expect(parseAmount('12.345')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
    expect(isAmount('')).toBe(false);
  });
});
