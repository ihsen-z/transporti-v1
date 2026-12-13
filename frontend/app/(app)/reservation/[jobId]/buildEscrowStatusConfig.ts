import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
interface buildEscrowStatusConfigOptions {
  t: AppTranslationKeys;
}

/** Libellé, couleur et icône de chaque statut de séquestre. */
export function buildEscrowStatusConfig({ t }: buildEscrowStatusConfigOptions) {
  const escrowStatusConfig: Record<
    string,
    { label: string; color: string; bg: string }
  > = {
    INITIATED: {
      label: t.booking.escrowInitiated,
      color: "text-warning-700",
      bg: "bg-warning-50 border-warning-200",
    },
    HELD: {
      label: t.booking.escrowHeld,
      color: "text-green-700",
      bg: "bg-green-50 border-green-200",
    },
    RELEASED: {
      label: t.booking.escrowReleasedStatus,
      color: "text-blue-700",
      bg: "bg-blue-50 border-blue-200",
    },
    REFUNDED: {
      label: t.booking.escrowRefunded,
      color: "text-blue-700",
      bg: "bg-blue-50 border-blue-200",
    },
    FAILED: {
      label: t.booking.escrowFailed,
      color: "text-error-700",
      bg: "bg-error-50 border-error-200",
    },
  };

  return escrowStatusConfig;
}
