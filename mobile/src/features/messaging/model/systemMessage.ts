import type { TFunction } from 'i18next';
import { formatApiAmount } from '@/shared/format/money';
import { libelleTrajet } from '@/features/trips/data/governorates';
import { ancrerSensLecture } from '@/shared/format/sensLecture';

// Messages automatiques de la messagerie, dans la langue de l'écran.
//
// Le serveur les rédigeait en français, en texte libre : un utilisateur
// arabophone lisait « Mission terminée — La livraison a été confirmée »
// au milieu d'un écran en arabe (recette du 09/12). Il envoie maintenant un
// CODE et ses valeurs ; on écrit la phrase ici. Le texte du serveur reste le
// repli : ancien message sans code, ou code que cette version ne connaît pas.

/** Ce qu'il faut d'un message pour l'écrire : commun au fil et à l'aperçu. */
export interface MessageTraduisible {
  content: string;
  is_system: boolean;
  system_code?: string;
  system_params?: Record<string, unknown>;
}

// Les anciens messages commencent par un pictogramme (« ✅ Demande acceptée »).
// La charte n'en veut pas ; on le retire à l'affichage, la base reste intacte.
const PICTOGRAMME_EN_TETE = /^[\p{Extended_Pictographic}️‍\s]+/u;

function sansPictogramme(texte: string): string {
  return texte.replace(PICTOGRAMME_EN_TETE, '');
}

/** Texte à afficher pour un message, automatique ou non. */
export function texteDuMessage(message: MessageTraduisible, t: TFunction): string {
  if (!message.is_system) return message.content;

  const code = message.system_code;
  const cle = `system_messages.${code}`;
  if (code && t(cle, { defaultValue: '' }) !== '') {
    const valeurs = message.system_params ?? {};
    return ancrerSensLecture(
      t(cle, {
        ...valeurs,
        // Le montant arrive brut (« 170.00 ») : même formateur que partout.
        amount: formatApiAmount(valeurs.amount as string | number | null | undefined),
        // Le motif d'un litige arrive en code (« DAMAGED_ITEMS »).
        ...(code === 'DISPUTE_OPENED' && {
          reason: t(`disputes.reason.${String(valeurs.reason)}`, {
            defaultValue: String(valeurs.reason),
          }),
        }),
      }),
    );
  }
  return sansPictogramme(message.content);
}

/** Ce qu'il faut d'une conversation pour lui donner un titre. */
export interface ConversationTitrable {
  job_title: string;
  job_pickup_governorate?: string;
  job_dropoff_governorate?: string;
}

/**
 * Titre court d'une conversation : « Sfax → Tunis », dans la langue de
 * l'écran. Les adresses complètes étaient tronquées au point que deux
 * conversations portaient le même titre.
 */
export function titreConversation(conv: ConversationTitrable): string {
  if (conv.job_pickup_governorate && conv.job_dropoff_governorate) {
    return libelleTrajet(conv.job_pickup_governorate, conv.job_dropoff_governorate);
  }
  return conv.job_title;
}
