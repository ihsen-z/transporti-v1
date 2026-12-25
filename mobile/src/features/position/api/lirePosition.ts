import * as Location from 'expo-location';

export type LecturePosition =
  | { ok: true; lat: number; lng: number }
  | { ok: false; raison: 'refusee' | 'indisponible' };

// Au-delà, on arrête d'attendre le GPS : à l'intérieur d'un bâtiment, le
// premier relevé peut ne jamais arriver.
const DELAI_GPS_MS = 10_000;
// Une position de moins de cinq minutes fait l'affaire : le serveur l'arrondit
// de toute façon à 5 km.
const AGE_MAX_MS = 5 * 60_000;

function delai(ms: number): Promise<null> {
  return new Promise((resolve) => setTimeout(() => resolve(null), ms));
}

/**
 * Lit la position du téléphone, application ouverte (jamais en arrière-plan).
 *
 * La permission est demandée ici, au moment où le transporteur appuie sur
 * « Partager » : hors contexte, on la refuse.
 */
export async function lirePosition(): Promise<LecturePosition> {
  // On ne redemande pas un accès déjà accordé : si le transporteur a choisi la
  // localisation « approximative », Android lui proposerait de passer en
  // « précise » à chaque appui (vu en recette le 25/12). L'approximatif suffit.
  let permission = await Location.getForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    permission = await Location.requestForegroundPermissionsAsync();
  }
  if (permission.status !== 'granted') return { ok: false, raison: 'refusee' };

  // Précision « équilibrée » : une centaine de mètres suffit largement, et elle
  // évite d'allumer le GPS quand le réseau sait déjà répondre.
  //
  // `mayShowUserSettingsDialog: false` : sinon Android ouvre un dialogue Google
  // (« activer la précision de la localisation ») au milieu d'une étape, et un
  // refus faisait échouer toute la lecture (vu en recette le 25/12).
  const releve = await Promise.race([
    Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
      mayShowUserSettingsDialog: false,
    }).catch(() => null),
    delai(DELAI_GPS_MS),
  ]);
  // Pas de relevé neuf (réglage refusé, intérieur d'un bâtiment) : la dernière
  // position connue du téléphone fait l'affaire si elle est récente.
  const position =
    releve ??
    (await Location.getLastKnownPositionAsync({ maxAge: AGE_MAX_MS }).catch(() => null));
  if (!position) return { ok: false, raison: 'indisponible' };
  return { ok: true, lat: position.coords.latitude, lng: position.coords.longitude };
}
