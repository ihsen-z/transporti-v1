import type { ReturnTripDetail } from "@/lib/services/returnTrips";
import {
  adresseParDefaut,
  composerCapacite,
  lireCapacite,
  resoudreGouvernorat,
  versChampDate,
  type ReturnTripForm,
} from "./formulaire";

/** Champs acceptés par PATCH /api/jobs/<id>/return-trip/. */
export interface ModificationTrajet {
  pickup_address?: string;
  pickup_governorate?: string;
  dropoff_address?: string;
  dropoff_governorate?: string;
  scheduled_time?: string;
  description?: string;
  price_tnd_min?: number | null;
  available_capacity?: string;
  available_capacity_kg?: number | null;
  available_capacity_m3?: number | null;
  instant_booking?: boolean;
}

/** L'adresse générée à la publication n'est pas une précision du transporteur. */
function adressePrecise(adresse: string, gouvernorat: string): string {
  return adresse === adresseParDefaut(gouvernorat) ? "" : adresse;
}

/** Remplit le formulaire avec un trajet publié. */
export function formulaireDepuisTrajet(
  trajet: ReturnTripDetail,
): ReturnTripForm {
  const { type, capacite } = lireCapacite(trajet.available_capacity ?? "");
  return {
    pickup_governorate: resoudreGouvernorat(trajet.pickup_governorate) ?? "",
    dropoff_governorate: resoudreGouvernorat(trajet.dropoff_governorate) ?? "",
    pickup_address: adressePrecise(
      trajet.pickup_address,
      trajet.pickup_governorate,
    ),
    dropoff_address: adressePrecise(
      trajet.dropoff_address,
      trajet.dropoff_governorate,
    ),
    scheduled_time: versChampDate(new Date(trajet.scheduled_time)),
    vehicle_type: type || (trajet.specifications?.vehicle_type ?? ""),
    available_capacity: capacite,
    price_tnd_min:
      trajet.price_tnd_min === null ? "" : String(Number(trajet.price_tnd_min)),
    description: trajet.description ?? "",
  };
}

/**
 * Ce qui a changé, et rien d'autre.
 *
 * Renvoyer tout le formulaire serait nuisible : la date perd ses secondes dans
 * le champ de saisie, donc paraîtrait modifiée (or un changement de date peut
 * fermer les demandes en cours), et un trajet expiré serait refusé pour sa date
 * alors qu'on ne corrige que sa note.
 */
export function modificationsDuTrajet(
  avant: ReturnTripForm,
  apres: ReturnTripForm,
  capacite: {
    /** Part choisie d'un geste ; `null` si la place est écrite librement. */
    part: "tout" | "moitie" | null;
    kg: number | null;
    m3: number | null;
  },
  reservation: { avant: boolean; apres: boolean },
): ModificationTrajet {
  const change = (champ: keyof ReturnTripForm) => avant[champ] !== apres[champ];
  const champs: ModificationTrajet = {};

  if (change("pickup_governorate")) {
    champs.pickup_governorate = apres.pickup_governorate;
  }
  if (change("dropoff_governorate")) {
    champs.dropoff_governorate = apres.dropoff_governorate;
  }
  if (change("pickup_governorate") || change("pickup_address")) {
    champs.pickup_address =
      apres.pickup_address || adresseParDefaut(apres.pickup_governorate);
  }
  if (change("dropoff_governorate") || change("dropoff_address")) {
    champs.dropoff_address =
      apres.dropoff_address || adresseParDefaut(apres.dropoff_governorate);
  }
  if (change("scheduled_time")) {
    champs.scheduled_time = new Date(apres.scheduled_time).toISOString();
  }
  if (change("description")) champs.description = apres.description;
  if (change("price_tnd_min")) {
    champs.price_tnd_min = apres.price_tnd_min
      ? parseFloat(apres.price_tnd_min)
      : null;
  }
  if (change("vehicle_type") || change("available_capacity")) {
    champs.available_capacity = composerCapacite(
      apres.vehicle_type,
      apres.available_capacity,
    );
  }
  // Une place réécrite librement efface l'ancien chiffre : le garder ferait
  // annoncer une capacité que le texte contredit.
  if (capacite.part !== null || change("available_capacity")) {
    champs.available_capacity_kg = capacite.kg;
    champs.available_capacity_m3 = capacite.m3;
  }
  if (reservation.avant !== reservation.apres) {
    champs.instant_booking = reservation.apres;
  }
  return champs;
}
