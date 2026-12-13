/* -------------------------------------------------------------------------- */
/*  Types & Config                                                             */
/* -------------------------------------------------------------------------- */

export type VerificationStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED";

export const statusColors: Record<VerificationStatus, string> = {
  PENDING_REVIEW: "bg-orange-100 text-orange-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-error-100 text-error-700",
};

export const statusLabels: Record<VerificationStatus, string> = {
  PENDING_REVIEW: "En attente",
  APPROVED: "Approuvé",
  REJECTED: "Rejeté",
};

export const profileStatusLabels: Record<
  string,
  { label: string; color: string }
> = {
  UNVERIFIED: {
    label: "Non vérifié",
    color: "bg-neutral-100 text-neutral-600",
  },
  PENDING: { label: "En attente", color: "bg-orange-100 text-orange-700" },
  PARTIALLY_REVIEWED: {
    label: "Partiellement vérifié",
    color: "bg-blue-50 text-blue-700",
  },
  VERIFIED: { label: "Vérifié", color: "bg-green-100 text-green-700" },
  REJECTED: { label: "Rejeté", color: "bg-error-100 text-error-700" },
  SUSPENDED: { label: "Suspendu", color: "bg-neutral-200 text-neutral-800" },
};

/* -------------------------------------------------------------------------- */
/*  Sub-filter types                                                           */
/* -------------------------------------------------------------------------- */

export type VerifFilterTab = "ALL" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";

export type ProfileFilterTab =
  | "ALL"
  | "UNVERIFIED"
  | "PENDING"
  | "PARTIALLY_REVIEWED"
  | "VERIFIED"
  | "REJECTED";

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export type MainView = "requests" | "profiles";
