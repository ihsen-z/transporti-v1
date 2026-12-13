import type { JobFormData } from "@/lib/types/jobs";

export const STEPS = [
  { id: "type" },
  { id: "location" },
  { id: "details" },
  { id: "schedule" },
  { id: "preview" },
];

// Délai minimum avant la date souhaitée — règle unique, affichée et validée.
export const MIN_SCHEDULE_DELAY_MS = 24 * 60 * 60 * 1000;

// datetime-local attend une valeur en heure LOCALE ; toISOString() (UTC)
// décalerait la borne d'une heure en Tunisie.
export const toLocalDatetimeValue = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const makeInitialFormData = (isReturnTrip: boolean): JobFormData => ({
  job_type: (isReturnTrip ? "TRANSPORT" : null) as
    | "TRANSPORT"
    | "MOVING"
    | null,
  pickup_address: "",
  pickup_governorate: "",
  pickup_lat: null as number | null,
  pickup_lng: null as number | null,
  pickup_hint: "",
  dropoff_address: "",
  dropoff_governorate: "",
  dropoff_lat: null as number | null,
  dropoff_lng: null as number | null,
  dropoff_hint: "",
  description: "",
  photos: [] as string[],
  specifications: {},
  scheduled_time: "",
  price_tnd_min: "",
  price_tnd_max: "",
  available_capacity: "", // For return trips only
});
