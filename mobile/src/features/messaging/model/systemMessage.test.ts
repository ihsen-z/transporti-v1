import i18n from '@/core/i18n';
import { texteDuMessage, titreConversation } from './systemMessage';

const t = i18n.getFixedT('fr');
const tAr = i18n.getFixedT('ar');

describe('texteDuMessage', () => {
  it('laisse intact un message écrit par une personne', () => {
    expect(texteDuMessage({ content: 'Bonjour ✅', is_system: false }, t)).toBe(
      'Bonjour ✅',
    );
  });

  it('écrit un message automatique dans la langue demandée', () => {
    const message = {
      content: 'Mission terminée — La livraison a été confirmée.',
      is_system: true,
      system_code: 'JOB_COMPLETED',
    };
    expect(texteDuMessage(message, t)).toMatch(/^Mission terminée/);
    expect(texteDuMessage(message, tAr)).toMatch(/^المهمة انتهات/);
  });

  it('formate le montant et ne laisse pas de sigle interne', () => {
    const texte = texteDuMessage(
      {
        content: 'Montant : 170.00 TND (COD)',
        is_system: true,
        system_code: 'REQUEST_ACCEPTED_COD',
        system_params: { amount: '170.00' },
      },
      t,
    );
    expect(texte).toContain('170 TND');
    expect(texte).not.toContain('COD');
    expect(texte).not.toContain('170.00');
  });

  it('retombe sur le texte du serveur pour un code inconnu ou absent', () => {
    expect(
      texteDuMessage(
        { content: 'Texte du serveur', is_system: true, system_code: 'INCONNU' },
        t,
      ),
    ).toBe('Texte du serveur');
    expect(texteDuMessage({ content: 'Ancien message', is_system: true }, t)).toBe(
      'Ancien message',
    );
  });

  it('retire le pictogramme en tête d un ancien message', () => {
    expect(texteDuMessage({ content: '✅ Demande acceptée', is_system: true }, t)).toBe(
      'Demande acceptée',
    );
  });
});

describe('titreConversation', () => {
  it('donne un titre court quand les gouvernorats sont connus', () => {
    const titre = titreConversation({
      job_title: 'Centre Ville, Sfax → Centre Ville, Tunis',
      job_pickup_governorate: 'Sfax',
      job_dropoff_governorate: 'Tunis',
    });
    expect(titre).toMatch(/Sfax|صفاقس/);
    expect(titre).not.toContain('Centre Ville');
  });

  it('garde le titre du serveur sinon', () => {
    expect(titreConversation({ job_title: 'A → B' })).toBe('A → B');
  });
});
