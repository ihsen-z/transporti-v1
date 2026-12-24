// Lecture de la position dans le navigateur, page ouverte uniquement.

export type LecturePosition =
  | { ok: true; lat: number; lng: number }
  | { ok: false; raison: "refusee" | "indisponible" };

const DELAI_MS = 10_000;
// Une position de moins de cinq minutes suffit : le serveur arrondit à 5 km.
const AGE_MAX_MS = 5 * 60_000;

/** Demande la position. Le navigateur affiche sa propre demande d'accord. */
export function lirePosition(): Promise<LecturePosition> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({ ok: false, raison: "indisponible" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({ ok: true, lat: p.coords.latitude, lng: p.coords.longitude }),
      (erreur) =>
        resolve({
          ok: false,
          raison:
            erreur.code === erreur.PERMISSION_DENIED
              ? "refusee"
              : "indisponible",
        }),
      { enableHighAccuracy: false, timeout: DELAI_MS, maximumAge: AGE_MAX_MS },
    );
  });
}

/**
 * La position, seulement si l'accord a DÉJÀ été donné.
 *
 * Sert aux jalons : on y joint la position quand c'est possible, mais on ne
 * fait jamais surgir une demande d'accord au milieu d'un autre geste.
 */
export async function lirePositionSiAutorisee(): Promise<LecturePosition> {
  try {
    const etat = await navigator.permissions.query({ name: "geolocation" });
    if (etat.state !== "granted") return { ok: false, raison: "refusee" };
  } catch {
    return { ok: false, raison: "indisponible" };
  }
  return lirePosition();
}
