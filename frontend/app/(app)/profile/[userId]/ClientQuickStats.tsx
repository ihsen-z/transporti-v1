"use client";

import { Briefcase, CheckCircle2, Package, Star } from "lucide-react";
import { ClientStatCard } from "./ClientStatCard";
import type { ClientData } from "./clientProfileTypes";

interface ClientQuickStatsProps {
  c: ClientData;
}

/** Chiffres clés du client. */
export default function ClientQuickStats({ c }: ClientQuickStatsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <ClientStatCard
          icon={Package}
          label="Annonces"
          value={c.total_jobs_posted}
          accent="bg-warning-50 text-warning-600"
        />
        <ClientStatCard
          icon={CheckCircle2}
          label="Terminées"
          value={c.completed_jobs}
          accent="bg-green-50 text-green-600"
        />
        <ClientStatCard
          icon={Briefcase}
          label="En cours"
          value={c.active_jobs}
          accent="bg-blue-50 text-blue-600"
        />
        <ClientStatCard
          icon={Star}
          label="Note"
          value={c.rating > 0 ? `${c.rating}/5` : "--"}
          accent="bg-warning-50 text-warning-500"
        />
      </div>
    </>
  );
}
