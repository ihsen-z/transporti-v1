import { joindreListe, separateurListe } from './liste';

describe('joindreListe', () => {
  it('sépare par une virgule latine en français', () => {
    expect(joindreListe(['Ariana', 'Ben Arous'], 'fr')).toBe('Ariana, Ben Arous');
  });

  it('sépare par la virgule arabe en arabe', () => {
    expect(joindreListe(['أريانة', 'بن عروس', 'منوبة'], 'ar')).toBe('أريانة، بن عروس، منوبة');
    expect(separateurListe('ar')).not.toContain(',');
  });

  it('rend un élément seul tel quel', () => {
    expect(joindreListe(['Tunis'], 'ar')).toBe('Tunis');
  });
});
