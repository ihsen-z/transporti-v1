"use client";

import type { AdminStats } from "@/lib/services/types";
import { CreditCard, Clock, Lock, DollarSign } from "lucide-react";
import StatCard from "@/components/admin/StatCard";
import { formatCurrency } from "@/lib/format";
import { type AdminPayment } from "@/lib/services/types";

interface PaymentsKpisProps {
  stats: AdminStats;
  heldPayments: AdminPayment[];
  blockedPayments: AdminPayment[];
}

/** Indicateurs financiers. */
export default function PaymentsKpis({
  stats,
  heldPayments,
  blockedPayments,
}: PaymentsKpisProps) {
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Escrow Total"
          value={formatCurrency(stats.totalEscrow)}
          subtitle="Fonds gérés sur la plateforme"
          icon={CreditCard}
          color="primary"
        />
        <StatCard
          title="En Attente"
          value={formatCurrency(stats.pendingEscrow)}
          subtitle={`${heldPayments.length} transactions`}
          icon={Clock}
          color="warning"
        />
        <StatCard
          title="Bloqué (Litiges)"
          value={formatCurrency(stats.blockedEscrow)}
          subtitle={`${blockedPayments.length} cas en cours`}
          icon={Lock}
          color="danger"
        />
        <StatCard
          title="Revenu Plateforme"
          value={formatCurrency(stats.platformRevenue)}
          subtitle="Commissions réelles"
          icon={DollarSign}
          color="accent"
        />
      </div>
    </>
  );
}
