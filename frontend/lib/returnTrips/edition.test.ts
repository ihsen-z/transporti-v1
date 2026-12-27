import { describe, expect, it } from "vitest";
import type { ReturnTripDetail } from "@/lib/services/returnTrips";
import { formulaireDepuisTrajet, modificationsDuTrajet } from "./edition";
import { composerCapacite, lireCapacite } from "./formulaire";

const TRAJET: ReturnTripDetail = {
  id: 7,
  job_type: "TRANSPORT",
  status: "PUBLISHED",
  pickup_address: "Centre Sfax",
  pickup_governorate: "Sfax",
  dropoff_address: "Port de Radès",
  dropoff_governorate: "Tunis",
  scheduled_time: "2030-03-04T08:15:42.123Z",
  description: "Bâché",
  is_return_trip: true,
  available_capacity: "Camion — 5000 kg",
  available_capacity_kg: "5000.00",
  available_capacity_m3: null,
  created_at: "2030-01-01T00:00:00Z",
  updated_at: "2030-01-01T00:00:00Z",
  owner: { id: 1 },
  price_tnd_min: "150.00",
  instant_booking: false,
  specifications: { vehicle_type: "camion" },
};
const LIBRE = { part: null, kg: null, m3: null };
const INCHANGEE = { avant: false, apres: false };

describe("édition d'un trajet retour", () => {
  const avant = formulaireDepuisTrajet(TRAJET);

  it("préremplit le formulaire", () => {
    expect(avant).toMatchObject({
      pickup_governorate: "Sfax",
      pickup_address: "",
      dropoff_address: "Port de Radès",
      vehicle_type: "camion",
      available_capacity: "5000 kg",
      price_tnd_min: "150",
      description: "Bâché",
    });
  });

  it("n'envoie rien quand rien n'a changé, pas même la date", () => {
    expect(modificationsDuTrajet(avant, avant, LIBRE, INCHANGEE)).toEqual({});
  });

  it("n'envoie que le champ modifié", () => {
    const apres = { ...avant, description: "Plateau" };
    expect(modificationsDuTrajet(avant, apres, LIBRE, INCHANGEE)).toEqual({
      description: "Plateau",
    });
  });

  it("suit le gouvernorat dans l'adresse par défaut", () => {
    const apres = { ...avant, pickup_governorate: "Sousse" };
    expect(modificationsDuTrajet(avant, apres, LIBRE, INCHANGEE)).toEqual({
      pickup_governorate: "Sousse",
      pickup_address: "Centre Sousse",
    });
  });

  it("efface le prix et la capacité chiffrée devenus faux", () => {
    const apres = {
      ...avant,
      price_tnd_min: "",
      available_capacity: "2 palettes",
    };
    expect(modificationsDuTrajet(avant, apres, LIBRE, INCHANGEE)).toEqual({
      price_tnd_min: null,
      available_capacity: "Camion — 2 palettes",
      available_capacity_kg: null,
      available_capacity_m3: null,
    });
  });

  it("garde un texte de capacité libre tel quel", () => {
    expect(lireCapacite("2 tonnes, camion bâché")).toEqual({
      type: "",
      capacite: "2 tonnes, camion bâché",
    });
    expect(lireCapacite(composerCapacite("fourgon", ""))).toEqual({
      type: "fourgon",
      capacite: "",
    });
  });
});
