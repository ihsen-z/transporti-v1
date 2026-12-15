import i18n from '@/core/i18n';
import { texteNotification } from './texteNotification';

const t = i18n.getFixedT('fr');
const tAr = i18n.getFixedT('ar');

const demande = {
  title: 'Nouvelle demande sur votre trajet retour',
  message: 'Leila propose 170.00 TND pour votre trajet Sfax → Tunis.',
  metadata: {
    i18n: 'REQUEST_RECEIVED',
    name: 'Leila',
    amount: '170.00',
    from: 'Sfax',
    to: 'Tunis',
  },
};

describe('texteNotification', () => {
  it('récrit la notification avec un montant propre', () => {
    const { titre, corps } = texteNotification(demande, t);
    expect(titre).toBe('Nouvelle demande sur votre trajet retour');
    expect(corps).toContain('Leila propose 170 TND');
    expect(corps).not.toContain('170.00');
  });

  it('l écrit en arabe pour un écran arabe', () => {
    const { titre, corps } = texteNotification(demande, tAr);
    expect(titre).toMatch(/طلب جديد/);
    expect(corps).toContain('170 د.ت');
  });

  it('cite le motif saisi par le transporteur', () => {
    const { corps } = texteNotification(
      {
        title: 'x',
        message: 'y',
        metadata: { i18n: 'REQUEST_REJECTED', note: 'Camion plein' },
      },
      t,
    );
    expect(corps).toBe('Le transporteur a refusé votre demande. Motif : Camion plein');
  });

  it('annonce une annulation par l équipe avec son motif', () => {
    const { titre, corps } = texteNotification(
      {
        title: 'x',
        message: 'x',
        metadata: {
          i18n: 'JOB_CANCELLED_BY_ADMIN',
          from: 'Sfax',
          to: 'Tunis',
          note: 'Véhicule en panne',
        },
      },
      t,
    );
    expect(titre).toBe('Transport annulé');
    expect(corps).toContain("Sfax → Tunis a été annulé par l'équipe Transporti.");
    expect(corps).toContain('Motif : Véhicule en panne');
  });

  it('garde le texte reçu comme corps d un nouveau message', () => {
    const { titre, corps } = texteNotification(
      {
        title: 'x',
        message: 'Bonjour, je suis en route',
        metadata: { i18n: 'MESSAGE_RECEIVED', name: 'Youssef B.' },
      },
      t,
    );
    expect(titre).toBe('Nouveau message de Youssef B.');
    expect(corps).toBe('Bonjour, je suis en route');
  });

  it('retombe sur le texte du serveur sans clé, pictogramme retiré', () => {
    expect(
      texteNotification(
        { title: '&#128233; Nouvelle demande', message: 'Corps', metadata: {} },
        t,
      ),
    ).toEqual({ titre: 'Nouvelle demande', corps: 'Corps' });
    expect(
      texteNotification(
        { title: 'Titre', message: 'Corps', metadata: { i18n: 'INCONNUE' } },
        t,
      ),
    ).toEqual({ titre: 'Titre', corps: 'Corps' });
  });
});
