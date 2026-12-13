"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { type SettingsTab, TABS } from "./settingsConfig";

interface SettingsTabsNavProps {
  setActiveTab: Dispatch<SetStateAction<SettingsTab>>;
  activeTab: SettingsTab;
  t: AppTranslationKeys;
}

/** Onglets des paramètres. */
export default function SettingsTabsNav({
  setActiveTab,
  activeTab,
  t,
}: SettingsTabsNavProps) {
  return (
    <>
      <div className="lg:w-56 flex-shrink-0">
        <div className="flex lg:flex-col gap-1 bg-neutral-100 lg:bg-transparent rounded-xl lg:rounded-none p-1 lg:p-0 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? "bg-white text-neutral-900 shadow-sm lg:bg-brand-600/5 lg:text-brand-600"
                  : "text-neutral-500 hover:text-neutral-700 lg:hover:bg-neutral-50"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {(t.settings as unknown as Record<string, string>)[
                tab.labelKey
              ] || tab.labelKey}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
