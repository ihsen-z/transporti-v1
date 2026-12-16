/**
 * Ce que le serveur écrit en français et qu'on récrit dans la langue de
 * l'écran : noms de gouvernorats et notifications.
 *
 * En français les tables sont vides : on garde le texte du serveur. La copie
 * arabe (locales/serveur.ar.json) est tenue identique à celle du serveur et de
 * l'application mobile par un test (mobile, texteNotificationServeur.test.ts).
 */
import { useCallback } from "react";
import { useAppI18n } from "./useAppI18n";
import { formatAmountCompact } from "@/lib/format";
import { interpolate } from "./interpolate";

export interface TextesServeur {
  gouvernorats: Record<string, string>;
  notif_texts: Record<string, string | { title: string; body?: string }>;
}

/** Texte du serveur tant que l'adresse est cachée (address_privacy.py). */
const ADRESSE_MASQUEE = "Adresse communiquée après accord";

/** « Le Kef », « Kef » et « Kébili », « Kebili » désignent la même ville. */
function cleVille(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/^le /, "");
}

export function nomVille(
  nom: string | null | undefined,
  serveur: TextesServeur,
): string {
  if (!nom) return "";
  const cle = cleVille(nom);
  const trouve = Object.entries(serveur.gouvernorats).find(
    ([code]) => cleVille(code) === cle,
  );
  return trouve ? trouve[1] : nom;
}

/**
 * Lieu affiché : un gouvernorat, une adresse libre (laissée telle que saisie),
 * ou l'un des deux textes que le système écrit à la place d'une adresse.
 */
export function nomLieu(
  lieu: string | null | undefined,
  serveur: TextesServeur,
  textes: { adresseMasquee: string; centreVille: string },
): string {
  if (!lieu) return "";
  if (lieu === ADRESSE_MASQUEE) return textes.adresseMasquee;
  // « Centre Sfax » : adresse par défaut d'un trajet publié sans adresse.
  const centre = /^Centre (.+)$/.exec(lieu)?.[1];
  if (centre) {
    const ville = nomVille(centre, serveur);
    if (ville !== centre) return interpolate(textes.centreVille, { ville });
  }
  return nomVille(lieu, serveur);
}

/** Nom d'un gouvernorat, et trajet « départ → arrivée », dans la langue de l'écran. */
export function useVilles() {
  const { t, isRTL } = useAppI18n();
  const serveur = t.serveur as TextesServeur;
  const ville = useCallback(
    (nom: string | null | undefined) => nomLieu(nom, serveur, t.ecrans.commun),
    [serveur, t],
  );
  const trajet = useCallback(
    // En arabe on lit, donc on va, de droite à gauche.
    (depart: string, arrivee: string) =>
      `${ville(depart)} ${isRTL ? "←" : "→"} ${ville(arrivee)}`,
    [ville, isRTL],
  );
  return { ville, trajet };
}

interface NotificationTraduisible {
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}

/**
 * Titre et corps d'une notification dans la langue de l'écran. Mêmes règles que
 * l'application mobile ; sans clé connue, le texte du serveur reste.
 */
export function texteNotification(
  notif: NotificationTraduisible,
  serveur: TextesServeur,
): { titre: string; corps: string } {
  const meta = notif.metadata ?? {};
  const repli = { titre: notif.title, corps: notif.message };
  const modele = serveur.notif_texts[String(meta.i18n ?? "")];
  if (!modele || typeof modele === "string") return repli;

  const texte = (cle: string) =>
    meta[cle] === undefined || meta[cle] === null ? "" : String(meta[cle]);
  const valeurs = {
    name: texte("name"),
    amount: texte("amount") ? formatAmountCompact(Number(meta.amount)) : "—",
    from: nomVille(texte("from"), serveur),
    to: nomVille(texte("to"), serveur),
    job: texte("job_id"),
    resolution: texte("resolution"),
  };
  // Les textes partagés écrivent {{nom}} (i18next), le site {nom}.
  const remplir = (modeleTexte: string, v: Record<string, string>) =>
    interpolate(modeleTexte.replace(/\{\{(\w+)\}\}/g, "{$1}"), v);

  const titre = remplir(modele.title, valeurs);
  // Pas de corps traduit : le corps EST une donnée (le texte d'un message reçu).
  if (!modele.body) return { titre, corps: notif.message };
  const corps = remplir(modele.body, valeurs);
  const note = texte("note").trim();
  const phraseNote = serveur.notif_texts.note;
  return {
    titre,
    corps:
      note && typeof phraseNote === "string"
        ? `${corps} ${remplir(phraseNote, { note })}`
        : corps,
  };
}

export function useTexteNotification() {
  const { t } = useAppI18n();
  const serveur = t.serveur as TextesServeur;
  return useCallback(
    (notif: NotificationTraduisible) => texteNotification(notif, serveur),
    [serveur],
  );
}
