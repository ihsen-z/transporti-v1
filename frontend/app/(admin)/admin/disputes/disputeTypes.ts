/* -------------------------------------------------------------------------- */
/*  Status Config                                                              */
/* -------------------------------------------------------------------------- */

export type DisputeStatus = "OPEN" | "INVESTIGATING" | "RESOLVED" | "REJECTED";

export const statusColors: Record<DisputeStatus, string> = {
  OPEN: "bg-error-100 text-error-700",
  INVESTIGATING: "bg-blue-50 text-blue-700",
  RESOLVED: "bg-green-100 text-green-700",
  REJECTED: "bg-neutral-100 text-neutral-600",
};

export const statusLabels: Record<DisputeStatus, string> = {
  OPEN: "Ouvert",
  INVESTIGATING: "Investigation",
  RESOLVED: "Résolu",
  REJECTED: "Rejeté",
};

export const reasonLabels: Record<string, string> = {
  DAMAGED_ITEMS: "Objets endommagés",
  NO_SHOW: "Non-présentation",
  PAYMENT_ISSUE: "Problème de paiement",
  LATE_DELIVERY: "Livraison tardive",
  HARASSMENT: "Harcèlement",
  FRAUD: "Fraude suspectée",
  OTHER: "Autre",
};

/* -------------------------------------------------------------------------- */
/*  Component                                                                  */
/* -------------------------------------------------------------------------- */

export type FilterTab = "ALL" | "OPEN" | "INVESTIGATING" | "RESOLVED";
