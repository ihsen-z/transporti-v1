import React from "react";
import {
  Clock,
  CheckCircle,
  XCircle,
  Search as SearchIcon,
} from "lucide-react";
import { type AppTranslationKeys } from "@/lib/i18n/useAppI18n";

export type DisputesT = AppTranslationKeys["disputes"];

/* -------------------------------------------------------------------------- */
/*  Status helpers                                                            */
/* -------------------------------------------------------------------------- */

export function getStatusConfig(
  t: DisputesT,
): Record<
  string,
  { label: string; color: string; bgColor: string; icon: React.ElementType }
> {
  return {
    OPEN: {
      label: t.statusOpen,
      color: "text-warning-700",
      bgColor: "bg-warning-50 border-warning-200",
      icon: Clock,
    },
    INVESTIGATING: {
      label: t.statusInvestigating,
      color: "text-blue-700",
      bgColor: "bg-blue-50 border-blue-200",
      icon: SearchIcon,
    },
    RESOLVED: {
      label: t.statusResolved,
      color: "text-green-700",
      bgColor: "bg-green-50 border-green-200",
      icon: CheckCircle,
    },
    REJECTED: {
      label: t.statusRejected,
      color: "text-error-700",
      bgColor: "bg-error-50 border-error-200",
      icon: XCircle,
    },
  };
}

export function getReasonLabels(t: DisputesT): Record<string, string> {
  return {
    DAMAGED_ITEMS: t.reasonDamaged,
    LATE_DELIVERY: t.reasonLate,
    NO_SHOW: t.reasonNoShow,
    PAYMENT_ISSUE: t.reasonPayment,
    HARASSMENT: t.reasonHarassment,
    FRAUD: t.reasonFraud,
    OTHER: t.reasonOther,
  };
}

export function getJobTypeLabels(t: DisputesT): Record<string, string> {
  return {
    TRANSPORT: t.jobTypeTransport,
    MOVING: t.jobTypeMoving,
    DELIVERY: t.jobTypeDelivery,
  };
}
