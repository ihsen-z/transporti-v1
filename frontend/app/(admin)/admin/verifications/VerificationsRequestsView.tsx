"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import DataTable from "@/components/admin/DataTable";
import { type BackendVerification } from "@/lib/services/admin";
import { type MainView, type VerifFilterTab } from "./verificationTypes";

interface VerificationsRequestsViewProps {
  loading: boolean;
  mainView: MainView;
  verifFilterTabs: { value: VerifFilterTab; label: string }[];
  verifFilter: VerifFilterTab;
  allVerifications: BackendVerification[];
  setVerifFilter: Dispatch<SetStateAction<VerifFilterTab>>;
  filteredVerifications: BackendVerification[];
  pendingCount: number;
  verifColumns: (
    | {
        key: string;
        header: string;
        width: string;
        render: (v: BackendVerification) => JSX.Element;
      }
    | {
        key: string;
        header: string;
        render: (v: BackendVerification) => JSX.Element;
        width?: undefined;
      }
  )[];
}

/** Vue des demandes de vérification : filtres, chiffres, tableau. */
export default function VerificationsRequestsView({
  loading,
  mainView,
  verifFilterTabs,
  verifFilter,
  allVerifications,
  setVerifFilter,
  filteredVerifications,
  pendingCount,
  verifColumns,
}: VerificationsRequestsViewProps) {
  return (
    <>
      {!loading && mainView === "requests" && (
        <>
          {/* Verification Filter Tabs */}
          <div className="flex flex-wrap gap-2">
            {verifFilterTabs.map((tab) => {
              const isActive = verifFilter === tab.value;
              const count =
                tab.value === "ALL"
                  ? allVerifications.length
                  : allVerifications.filter((v) => v.status === tab.value)
                      .length;
              return (
                <button
                  key={tab.value}
                  onClick={() => setVerifFilter(tab.value)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? "bg-brand-600 text-white shadow-sm"
                      : "bg-surface dark:bg-[#1e293b] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-700"
                  }`}
                >
                  {tab.label}
                  <span
                    className={`ms-2 px-1.5 py-0.5 rounded text-xs ${isActive ? "bg-white/20" : "bg-neutral-100"}`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Stats Bar */}
          <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
            <div className="flex flex-wrap gap-6 text-sm">
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  Affichées:
                </span>
                <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
                  {filteredVerifications.length}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  En attente:
                </span>
                <span className="ms-2 font-semibold text-orange-600">
                  {pendingCount}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  Approuvées:
                </span>
                <span className="ms-2 font-semibold text-green-600">
                  {
                    allVerifications.filter((v) => v.status === "APPROVED")
                      .length
                  }
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  Rejetées:
                </span>
                <span className="ms-2 font-semibold text-error-600">
                  {
                    allVerifications.filter((v) => v.status === "REJECTED")
                      .length
                  }
                </span>
              </div>
            </div>
          </div>

          {/* Verifications Table */}
          <DataTable
            columns={verifColumns}
            data={filteredVerifications}
            emptyMessage="Aucune demande de vérification trouvée"
          />
        </>
      )}
    </>
  );
}
