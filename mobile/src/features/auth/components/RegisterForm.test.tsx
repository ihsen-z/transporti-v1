import { Linking } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/core/i18n'; // init i18n (effet de bord) — Txt() en a besoin.
import { RegisterForm } from './RegisterForm';

// L'inscription collecte nom, téléphone et e-mail : la politique de
// confidentialité doit y être accessible (exigence Google Play), et un lien
// sans adresse ne doit jamais être rendu.

const TERMS = 'https://exemple.test/conditions';
const PRIVACY = 'https://exemple.test/confidentialite';

// Objet mutable : chaque test choisit les URL que le build aurait posées.
const mockEnv = { termsUrl: '', privacyUrl: '' };
// Accesseur, et non valeur : la fabrique s'exécute avant l'initialisation de
// `mockEnv` (les imports sont remontés au-dessus par Babel).
jest.mock('@/core/env', () => ({
  get env() {
    return mockEnv;
  },
}));

jest.mock('../api/useRegister', () => ({
  useRegister: () => ({ mutate: jest.fn(), isPending: false, error: null }),
}));

beforeEach(() => {
  mockEnv.termsUrl = TERMS;
  mockEnv.privacyUrl = PRIVACY;
  jest.restoreAllMocks();
});

describe('mention légale sous le bouton', () => {
  it('affiche la phrase et les deux liens quand les URL existent', () => {
    render(<RegisterForm />);

    expect(screen.getByTestId('register-submit')).toBeTruthy();
    expect(screen.getByTestId('register-legal')).toBeTruthy();
    expect(screen.getByTestId('register-legal-terms')).toBeTruthy();
    expect(screen.getByTestId('register-legal-privacy')).toBeTruthy();
  });

  it('chaque lien ouvre sa page', () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    render(<RegisterForm />);

    fireEvent.press(screen.getByTestId('register-legal-terms'));
    fireEvent.press(screen.getByTestId('register-legal-privacy'));

    expect(openURL).toHaveBeenNthCalledWith(1, TERMS);
    expect(openURL).toHaveBeenNthCalledWith(2, PRIVACY);
  });

  it('ne rend pas le lien dont l URL manque', () => {
    mockEnv.termsUrl = '';
    render(<RegisterForm />);

    expect(screen.queryByTestId('register-legal-terms')).toBeNull();
    expect(screen.getByTestId('register-legal-privacy')).toBeTruthy();
  });

  it('ne rend rien du tout sans aucune URL', () => {
    mockEnv.termsUrl = '';
    mockEnv.privacyUrl = '';
    render(<RegisterForm />);

    expect(screen.queryByTestId('register-legal')).toBeNull();
    expect(screen.queryByTestId('register-legal-privacy')).toBeNull();
    // Le formulaire, lui, reste utilisable.
    expect(screen.getByTestId('register-submit')).toBeTruthy();
  });
});
