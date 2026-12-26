import appConfig from '../../app.config';

// Le garde-fou de build : un binaire diffusé (pilote, production) sans lien de
// confidentialité doit échouer AVANT d'être construit, jamais en développement.
const { verifierPagesLegales } = appConfig;
const URL_OK = 'https://transporti-frontend.onrender.com/confidentialite';

describe('verifierPagesLegales', () => {
  it.each(['pilote', 'production'])('refuse le profil %s sans URL', (profil) => {
    expect(() => verifierPagesLegales(profil, undefined)).toThrow(/EXPO_PUBLIC_PRIVACY_URL/);
    expect(() => verifierPagesLegales(profil, '')).toThrow(/EXPO_PUBLIC_PRIVACY_URL/);
  });

  it('refuse une adresse qui n est pas en https', () => {
    expect(() => verifierPagesLegales('production', 'http://exemple.tn/x')).toThrow();
  });

  it.each(['pilote', 'production'])('accepte le profil %s avec une URL https', (profil) => {
    expect(() => verifierPagesLegales(profil, URL_OK)).not.toThrow();
  });

  it('ne dit rien en développement ni sous Jest (pas de profil)', () => {
    expect(() => verifierPagesLegales(undefined, undefined)).not.toThrow();
    expect(() => verifierPagesLegales('development', '')).not.toThrow();
  });
});

describe('profils EAS', () => {
  // eas.json est la seule source de ces variables pour un build diffusé.
  const eas = jest.requireActual<{
    build: Record<string, { env?: Record<string, string> }>;
  }>('../../eas.json');

  it.each(['pilote', 'production'])('%s pose les trois pages légales', (profil) => {
    const env = eas.build[profil]?.env ?? {};
    expect(() => verifierPagesLegales(profil, env.EXPO_PUBLIC_PRIVACY_URL)).not.toThrow();
    expect(env.EXPO_PUBLIC_TERMS_URL).toMatch(/^https:\/\//);
    expect(env.EXPO_PUBLIC_HELP_URL).toMatch(/^https:\/\//);
  });
});
