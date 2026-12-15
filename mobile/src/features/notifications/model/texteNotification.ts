import type { TFunction } from 'i18next';
import { formatApiAmount } from '@/shared/format/money';
import { nomVille } from '@/features/trips/data/governorates';
import { ancrerSensLecture } from '@/shared/format/sensLecture';

// Titre et corps d'une notification, dans la langue de l'écran.
//
// Le serveur les rédige en français. Il joint maintenant une clé (`i18n`) et
// les valeurs de la phrase dans `metadata` : on récrit le texte ici. Sans clé,
// ou avec une clé que cette version ne connaît pas, on garde le texte du
// serveur — une notification ancienne reste lisible.

/** Ce qu'il faut d'une notification pour l'écrire. */
export interface NotificationTraduisible {
  title: string;
  message: string;
  metadata?: Record<string, unknown> | null;
}

export interface TexteNotification {
  titre: string;
  corps: string;
}

// Les anciens titres commencent par un pictogramme, parfois écrit en entité
// HTML (« &#128233; Nouvelle demande »). On le retire à l'affichage.
const PICTOGRAMME_EN_TETE = /^(?:&#\d+;|[\p{Extended_Pictographic}️‍\s])+/u;

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur : valeur == null ? '' : String(valeur);
}

export function texteNotification(
  notif: NotificationTraduisible,
  t: TFunction,
): TexteNotification {
  const meta = notif.metadata ?? {};
  const cle = texte(meta.i18n);
  const repli: TexteNotification = {
    titre: notif.title.replace(PICTOGRAMME_EN_TETE, ''),
    corps: notif.message,
  };
  if (!cle || t(`notif_texts.${cle}.title`, { defaultValue: '' }) === '') return repli;

  const valeurs = {
    name: texte(meta.name),
    amount: formatApiAmount(meta.amount as string | number | null | undefined),
    from: nomVille(texte(meta.from)),
    to: nomVille(texte(meta.to)),
    job: texte(meta.job_id),
    resolution: texte(meta.resolution),
  };
  const titre = ancrerSensLecture(t(`notif_texts.${cle}.title`, valeurs));
  // Pas de corps traduit : le corps EST une donnée (le texte d'un message reçu).
  const modele = t(`notif_texts.${cle}.body`, { ...valeurs, defaultValue: '' });
  if (modele === '') return { titre, corps: notif.message };

  // Motif, raison ou mot du transporteur : saisi par une personne, on le cite.
  const note = texte(meta.note).trim();
  const corps = note ? `${modele} ${t('notif_texts.note', { note })}` : modele;
  return { titre, corps: ancrerSensLecture(corps) };
}
