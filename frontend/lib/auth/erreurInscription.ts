/** Ce qui a empêché l'inscription, d'après le champ refusé par le serveur. */
export type ErreurInscription = "email" | "phone" | "password" | "inconnue";

/**
 * Le texte du serveur n'est qu'en français : l'écran écrit donc son propre
 * message, dans la langue de la personne, à partir du seul nom du champ.
 */
export function lireErreurInscription(corps: unknown): ErreurInscription {
  if (corps && typeof corps === "object") {
    if ("email" in corps) return "email";
    if ("phone" in corps) return "phone";
    if ("password" in corps || "password_confirm" in corps) return "password";
  }
  return "inconnue";
}
