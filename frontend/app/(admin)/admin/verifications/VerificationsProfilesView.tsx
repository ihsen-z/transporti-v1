"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import DataTable from "@/components/admin/DataTable";
import { type AdminTrustProfile } from "@/lib/services/admin";
import { type MainView, type ProfileFilterTab } from "./verificationTypes";

interface VerificationsProfilesViewProps {
  loading: boolean;
  mainView: MainView;
  profileFilterTabs: { value: ProfileFilterTab; label: string }[];
  profileFilter: ProfileFilterTab;
  allProfiles: AdminTrustProfile[];
  setProfileFilter: Dispatch<SetStateAction<ProfileFilterTab>>;
  filteredProfiles: AdminTrustProfile[];
  profilesWithDocs: AdminTrustProfile[];
  profilesNeedingReview: AdminTrustProfile[];
  profileColumns: (
    | {
        key: string;
        header: string;
        width: string;
        render: (p: AdminTrustProfile) => JSX.Element;
      }
    | {
        key: string;
        header: string;
        render: (p: AdminTrustProfile) => JSX.Element;
        width?: undefined;
      }
  )[];
}

/** Vue des profils transporteur : filtres, chiffres, tableau. */
export default function VerificationsProfilesView({
  loading,
  mainView,
  profileFilterTabs,
  profileFilter,
  allProfiles,
  setProfileFilter,
  filteredProfiles,
  profilesWithDocs,
  profilesNeedingReview,
  profileColumns,
}: VerificationsProfilesViewProps) {
  return (
    <>
      {!loading && mainView === "profiles" && (
        <>
          {/* Profile Filter Tabs */}
          <div className="flex flex-wrap gap-2">
            {profileFilterTabs.map((tab) => {
              const isActive = profileFilter === tab.value;
              const count =
                tab.value === "ALL"
                  ? allProfiles.length
                  : allProfiles.filter(
                      (p) => p.verificationStatus === tab.value,
                    ).length;
              return (
                <button
                  key={tab.value}
                  onClick={() => setProfileFilter(tab.value)}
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

          {/* Profile Stats Bar */}
          <div className="bg-surface dark:bg-[#1e293b] rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
            <div className="flex flex-wrap gap-6 text-sm">
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  Affichés:
                </span>
                <span className="ms-2 font-semibold text-neutral-900 dark:text-white">
                  {filteredProfiles.length}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  Avec documents:
                </span>
                <span className="ms-2 font-semibold text-blue-700">
                  {profilesWithDocs.length}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  À vérifier:
                </span>
                <span className="ms-2 font-semibold text-orange-600">
                  {profilesNeedingReview.length}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400">
                  Vérifiés:
                </span>
                <span className="ms-2 font-semibold text-green-600">
                  {
                    allProfiles.filter(
                      (p) => p.verificationStatus === "VERIFIED",
                    ).length
                  }
                </span>
              </div>
            </div>
          </div>

          {/* Profiles Table */}
          <DataTable
            columns={profileColumns}
            data={filteredProfiles}
            emptyMessage="Aucun profil transporteur trouvé"
          />
        </>
      )}
    </>
  );
}
