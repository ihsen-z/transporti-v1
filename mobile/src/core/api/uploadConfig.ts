// Réglages des envois de photos, pensés pour un téléphone d'entrée de gamme
// sur un réseau 3G instable.

/**
 * Compression demandée à `expo-image-picker` (0 à 1, défaut 1.0 = aucune).
 *
 * À 1.0, une photo de 12 Mpx pèse 4 à 8 Mo : elle dépasse la limite de 5 Mo du
 * serveur ou met plusieurs minutes à partir en 3G. À 0,5 elle tombe autour de
 * 1 Mo sans perte visible pour une preuve de livraison ou une marchandise.
 *
 * Le sélecteur n'offre AUCUN redimensionnement (doc Expo SDK 54) : il faudrait
 * `expo-image-manipulator`, un module natif de plus, donc un nouveau build.
 */
export const PHOTO_PICK_QUALITY = 0.5;

/**
 * Délai des requêtes multipart. Les 15 s des appels JSON coupaient un envoi
 * d'1 Mo en 3G bien avant sa fin ; 90 s laissent passer ~100 kbit/s.
 */
export const UPLOAD_TIMEOUT_MS = 90_000;
