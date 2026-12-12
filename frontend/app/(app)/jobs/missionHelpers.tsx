"use client";

import React from "react";
import {
  Truck,
  Home,
  Clock,
  CheckCircle,
  CalendarClock,
  FileText,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types & Helpers                                                            */
/* -------------------------------------------------------------------------- */

// T4.1 (lot 2) — segmentation par ce que la mission attend du transporteur.
//
// « À venir » (MATCHED) etait auparavant fondu dans « En cours » : or une
// mission acceptee mais pas demarree appelle une action differente — confirmer
// le depart — d une mission deja en route. Les melanger masquait ce qui
// attendait un geste.
//
// L onglet « Trajets retour » a ete retire : /retours (T1.3) porte desormais
// l inventaire, avec l edition, la prolongation et la depublication. Deux
// listes pour la meme chose, ce sont deux comptages a tenir d accord.
export type MissionFilter = "ALL" | "UPCOMING" | "IN_PROGRESS" | "COMPLETED";

export const MISSION_TABS: {
  id: MissionFilter;
  icon: React.ElementType;
}[] = [
  { id: "ALL", icon: FileText },
  { id: "UPCOMING", icon: CalendarClock },
  { id: "IN_PROGRESS", icon: Clock },
  { id: "COMPLETED", icon: CheckCircle },
];

export const JOB_TYPE_CONFIG = {
  TRANSPORT: {
    icon: Truck,
    className: "bg-blue-50 text-blue-700",
  },
  MOVING: {
    icon: Home,
    className: "bg-blue-50 text-blue-700",
  },
};

export function shortAddr(addr: string, max = 35): string {
  if (!addr || addr === "—") return addr;
  if (addr.length <= max) return addr;
  const parts = addr.split(",").map((p) => p.trim());
  if (parts.length >= 2) {
    const short = `${parts[0]}, ${parts[1]}`;
    return short.length <= max ? short : parts[0].slice(0, max) + "…";
  }
  return addr.slice(0, max) + "…";
}

export function getStatusConfig(status: string) {
  const map: Record<string, { label: string; color: string; bgColor: string }> =
    {
      PUBLISHED: {
        label: "Publiée",
        color: "text-warning-700",
        bgColor: "bg-warning-50 border-warning-200",
      },
      MATCHED: {
        label: "Attribuée",
        color: "text-blue-700",
        bgColor: "bg-blue-50 border-blue-200",
      },
      IN_PROGRESS: {
        label: "En cours",
        color: "text-brand-700",
        bgColor: "bg-brand-600/5 border-brand-600/20",
      },
      COMPLETED: {
        label: "Terminée",
        color: "text-green-700",
        bgColor: "bg-green-50 border-green-200",
      },
      CANCELLED: {
        label: "Annulée",
        color: "text-neutral-500",
        bgColor: "bg-neutral-100 border-neutral-200",
      },
      DISPUTED: {
        label: "Litige",
        color: "text-error-700",
        bgColor: "bg-error-50 border-error-200",
      },
    };
  return (
    map[status] || {
      label: status,
      color: "text-neutral-600",
      bgColor: "bg-neutral-100 border-neutral-200",
    }
  );
}
