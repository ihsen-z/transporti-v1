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
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') return { ok: false, raison: 'refusee' };

  try {
    // Précision « équilibrée » : une centaine de mètres suffit largement, et
    // elle évite d'allumer le GPS quand le réseau sait déjà répondre.
    const releve = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      delai(DELAI_GPS_MS),
    ]);
    const position =
      releve ?? (await Location.getLastKnownPositionAsync({ maxAge: AGE_MAX_MS }));
    if (!position) return { ok: false, raison: 'indisponible' };
    return { ok: true, lat: position.coords.latitude, lng: position.coords.longitude };
  } catch {
    return { ok: false, raison: 'indisponible' };
  }
}
