/* ------------------------------------------------------------------ */
/*  24 Gouvernorats de Tunisie                                         */
/* ------------------------------------------------------------------ */
export const GOVERNORATES = [
  "Tunis",
  "Ariana",
  "Ben Arous",
  "Manouba",
  "Nabeul",
  "Zaghouan",
  "Bizerte",
  "Béja",
  "Jendouba",
  "Kef",
  "Siliana",
  "Sousse",
  "Monastir",
  "Mahdia",
  "Sfax",
  "Kairouan",
  "Kasserine",
  "Sidi Bouzid",
  "Gabès",
  "Medenine",
  "Tataouine",
  "Gafsa",
  "Tozeur",
  "Kebili",
];

/**
 * Retrouve un gouvernorat de la liste à partir d'une valeur externe.
 *
 * Le backend stocke `pickup_governorate` en texte libre : rien ne garantit que
 * « Gabès » y soit accentué, ni que la casse corresponde. Une comparaison
 * stricte échouerait **silencieusement** — le formulaire s'ouvrirait vide et
 * l'amorce de fin de mission (T4.4) perdrait tout son intérêt, sans erreur
 * visible pour le diagnostiquer.
 *
 * On compare donc sur une forme normalisée : accents retirés, casse ignorée.
 * Retourne la valeur canonique de la liste, ou null si rien ne correspond.
 */
export function resoudreGouvernorat(valeur: string | null): string | null {
  if (!valeur) return null;
  const cible = valeur.trim();
  if (!cible) return null;
  // `sensitivity: "base"` ignore à la fois la casse et les accents. Préféré à
  // une normalisation NFD suivie d'un filtre de diacritiques : cette dernière
  // s'écrit avec des caractères combinants invisibles dans le source, qu'une
  // manipulation d'encodage casserait sans que rien ne le signale.
  return (
    GOVERNORATES.find(
      (g) => g.localeCompare(cible, "fr", { sensitivity: "base" }) === 0,
    ) ?? null
  );
}

/**
 * Date de départ pour un choix rapide, au format de `<input datetime-local>`.
 *
 * `joursApres = 0` signifie « aujourd'hui », et vaut **maintenant + 3 heures**,
 * pas 8 h du matin.
 *
 * Défaut trouvé en recette le 27/08 : la première version posait 8 h 00, une
 * heure déjà passée pour quiconque publie après le petit matin. Le champ la
 * refusait (son `min` est maintenant + 2 h) et la publication échouait en
 * silence. Or c'est précisément le cas d'usage visé — un transporteur qui vient
 * de livrer et rentre maintenant, souvent en fin de journée.
 *
 * Les jours suivants partent à 8 h : là, le matin est bien à venir.
 */
export function dateDepartRapide(joursApres: number): string {
  const d = new Date();
  if (joursApres === 0) {
    d.setHours(d.getHours() + 3, 0, 0, 0);
  } else {
    d.setDate(d.getDate() + joursApres);
    d.setHours(8, 0, 0, 0);
  }
  return versChampDate(d);
}

/** Date au format de `<input type="datetime-local">`, en heure locale. */
export function versChampDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Champs du formulaire de trajet retour, tous saisis en texte. */
export type ReturnTripForm = {
  pickup_governorate: string;
  dropoff_governorate: string;
  pickup_address: string;
  dropoff_address: string;
  scheduled_time: string;
  vehicle_type: string;
  available_capacity: string;
  price_tnd_min: string;
  description: string;
};

/** Formulaire vierge. */
export const FORMULAIRE_VIDE: ReturnTripForm = {
  pickup_governorate: "",
  dropoff_governorate: "",
  pickup_address: "",
  dropoff_address: "",
  scheduled_time: "",
  vehicle_type: "",
  available_capacity: "",
  price_tnd_min: "",
  description: "",
};

/**
 * Libellés enregistrés dans l'annonce : ils restent en français quelle que soit
 * la langue de l'écran, qui les traduit à l'affichage.
 */
export const LIBELLES_VEHICULE: Record<string, string> = {
  camion: "Camion",
  camionnette: "Camionnette",
  fourgon: "Fourgon",
  pickup: "Pickup",
  remorque: "Remorque",
};

const CAPACITE_INCONNUE = "Capacité non précisée";
const SEPARATEUR = " — ";

/** « Camion — 5000 kg » : le véhicule et la place, dans un seul champ texte. */
export function composerCapacite(type: string, capacite: string): string {
  const place = capacite || CAPACITE_INCONNUE;
  return type
    ? `${LIBELLES_VEHICULE[type] ?? type}${SEPARATEUR}${place}`
    : place;
}

/** Inverse de `composerCapacite`. Un texte libre est rendu entier, sans type. */
export function lireCapacite(texte: string): {
  type: string;
  capacite: string;
} {
  for (const [type, libelle] of Object.entries(LIBELLES_VEHICULE)) {
    const prefixe = `${libelle}${SEPARATEUR}`;
    if (texte.startsWith(prefixe)) {
      const place = texte.slice(prefixe.length);
      return { type, capacite: place === CAPACITE_INCONNUE ? "" : place };
    }
  }
  return { type: "", capacite: texte };
}

/** Adresse enregistrée quand le transporteur n'en précise aucune. */
export function adresseParDefaut(gouvernorat: string): string {
  return `Centre ${gouvernorat}`;
}
