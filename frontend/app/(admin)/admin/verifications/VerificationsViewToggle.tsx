"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import {
  type BackendVerification,
  type AdminTrustProfile,
} from "@/lib/services/admin";
import { Users, ClipboardList } from "lucide-react";
import { type MainView } from "./verificationTypes";

interface VerificationsViewToggleProps {
  setMainView: Dispatch<SetStateAction<MainView>>;
  mainView: MainView;
  allProfiles: AdminTrustProfile[];
  allVerifications: BackendVerification[];
  pendingCount: number;
}

/** Bascule entre les profils et les demandes. */
export default function VerificationsViewToggle({
  setMainView,
  mainView,
  allProfiles,
  allVerifications,
  pendingCount,
}: VerificationsViewToggleProps) {
  return (
    <>
      <div className="flex gap-1 bg-neutral-100 dark:bg-[#0f172a] rounded-xl p-1">
        <button
          onClick={() => setMainView("profiles")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
            mainView === "profiles"
              ? "bg-surface dark:bg-[#1e293b] text-neutral-900 dark:text-white shadow-sm"
              : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          }`}
        >
          <Users className="w-4 h-4" />
          Profils transporteurs
          <span
            className={`px-1.5 py-0.5 rounded text-xs ${
              mainView === "profiles"
                ? "bg-blue-50 text-blue-700"
                : "bg-neutral-200 text-neutral-500"
            }`}
          >
            {allProfiles.length}
          </span>
        </button>
        <button
          onClick={() => setMainView("requests")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
            mainView === "requests"
              ? "bg-surface dark:bg-[#1e293b] text-neutral-900 dark:text-white shadow-sm"
              : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          Demandes de vérification
          <span
            className={`px-1.5 py-0.5 rounded text-xs ${
              mainView === "requests"
                ? "bg-blue-50 text-blue-700"
                : "bg-neutral-200 text-neutral-500"
            }`}
          >
            {allVerifications.length}
          </span>
          {pendingCount > 0 && (
            <span className="w-2 h-2 rounded-full bg-orange-500" />
          )}
        </button>
      </div>
    </>
  );
}
