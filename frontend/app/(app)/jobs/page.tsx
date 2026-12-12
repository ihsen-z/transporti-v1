"use client";

import { useAuth } from "@/hooks/useAuth";
import { ClientJobsView } from "./ClientJobsView";
import { TransporterMissionsView } from "./TransporterMissionsView";

/* -------------------------------------------------------------------------- */
/*  Page — Role-aware routing                                                  */
/* -------------------------------------------------------------------------- */

export default function JobsListPage() {
  const { user } = useAuth();
  const role = user?.role?.toUpperCase();

  if (role === "TRANSPORTER") {
    return <TransporterMissionsView />;
  }

  return <ClientJobsView />;
}
