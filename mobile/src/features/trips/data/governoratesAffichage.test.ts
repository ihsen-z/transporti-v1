import { libelleTrajet, nomVille } from './governorates';

describe("affichage des gouvernorats selon la langue", () => {
  it('rend le nom français en français', () => {
    expect(nomVille('Sfax', 'fr')).toBe('Sfax');
  });

  it('rend le nom arabe en arabe, sans tenir compte de la casse', () => {
    expect(nomVille('Sfax', 'ar')).toBe('صفاقس');
    expect(nomVille('sfax ', 'ar')).toBe('صفاقس');
  });

  it('laisse intacte une valeur qui n est pas un gouvernorat', () => {
    expect(nomVille('Centre Ville, Tunis', 'ar')).toBe('Centre Ville, Tunis');
    expect(nomVille(null, 'ar')).toBe('');
  });

  it('retourne la flèche en arabe : on lit vers la gauche', () => {
    expect(libelleTrajet('Tunis', 'Sfax', 'fr')).toBe('Tunis → Sfax');
    expect(libelleTrajet('Tunis', 'Sfax', 'ar')).toBe('تونس ← صفاقس');
  });

  it('garde la flèche vers la droite entre deux adresses en lettres latines', () => {
    // Même dans un écran arabe, ce texte se lit de gauche à droite.
    expect(libelleTrajet('Centre Ville, Sfax', 'Centre Ville, Tunis', 'ar')).toBe(
      'Centre Ville, Sfax → Centre Ville, Tunis',
    );
  });
});
