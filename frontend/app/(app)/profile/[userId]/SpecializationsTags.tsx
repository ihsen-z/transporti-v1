"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import React from "react";
import { X, Plus } from "lucide-react";
import { type TransporterData } from "./transporterProfileTypes";

interface SpecializationsTagsProps {
  editing: boolean;
  t_i18n: AppTranslationKeys;
  editSpecs: string[];
  setEditSpecs: React.Dispatch<React.SetStateAction<string[]>>;
  newSpec: string;
  setNewSpec: React.Dispatch<React.SetStateAction<string>>;
  t: TransporterData;
}

/** Spécialités, en étiquettes ; ajout et retrait en modification. */
export default function SpecializationsTags({
  editing,
  t_i18n,
  editSpecs,
  setEditSpecs,
  newSpec,
  setNewSpec,
  t,
}: SpecializationsTagsProps) {
  return (
    <>
      {editing ? (
        <div className="relative z-10 mt-4">
          <p className="text-[10px] uppercase tracking-wider font-semibold text-white/50 mb-2">
            {t_i18n.profile.specializations}
          </p>
          <div className="flex flex-wrap gap-2">
            {editSpecs.map((spec) => (
              <span
                key={spec}
                className="inline-flex items-center gap-1.5 text-xs bg-white/15 text-white/90 px-3 py-1.5 rounded-full font-medium border border-white/15"
              >
                {spec}
                <button
                  onClick={() =>
                    setEditSpecs(editSpecs.filter((s) => s !== spec))
                  }
                  className="hover:text-red-300 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <div className="flex items-center gap-1">
              <input
                value={newSpec}
                onChange={(e) => setNewSpec(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newSpec.trim()) {
                    e.preventDefault();
                    if (!editSpecs.includes(newSpec.trim())) {
                      setEditSpecs([...editSpecs, newSpec.trim()]);
                    }
                    setNewSpec("");
                  }
                }}
                placeholder={t_i18n.profile.add}
                className="px-2 py-1 rounded-full bg-white/10 border border-white/20 text-white text-xs w-24 placeholder:text-white/30"
              />
              <button
                onClick={() => {
                  if (newSpec.trim() && !editSpecs.includes(newSpec.trim())) {
                    setEditSpecs([...editSpecs, newSpec.trim()]);
                    setNewSpec("");
                  }
                }}
                className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center text-white/70 hover:bg-white/25"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        t.specializations.length > 0 && (
          <div className="relative z-10 flex flex-wrap gap-2 mt-4">
            {t.specializations.map((spec) => (
              <span
                key={spec}
                className="text-xs bg-white/10 text-white/80 px-3 py-1.5 rounded-full font-medium border border-white/10"
              >
                {spec}
              </span>
            ))}
          </div>
        )
      )}
    </>
  );
}
