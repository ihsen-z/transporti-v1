"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import React from "react";
import { Check } from "lucide-react";
import { GOVERNORATES } from "./transporterProfileTypes";
import { useVilles } from "@/lib/i18n/textesServeur";

interface ServiceAreasEditorProps {
  editing: boolean;
  t_i18n: AppTranslationKeys;
  editAreas: string[];
  setEditAreas: React.Dispatch<React.SetStateAction<string[]>>;
}

/** Choix des gouvernorats desservis. */
export default function ServiceAreasEditor({
  editing,
  t_i18n,
  editAreas,
  setEditAreas,
}: ServiceAreasEditorProps) {
  const { ville } = useVilles();
  return (
    <>
      {editing && (
        <div className="mt-3">
          <p className="text-[10px] uppercase tracking-wider font-semibold text-white/40 mb-2">
            {t_i18n.profile.serviceZones}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {GOVERNORATES.map((gov) => {
              const selected = editAreas.includes(gov);
              return (
                <button
                  key={gov}
                  onClick={() =>
                    selected
                      ? setEditAreas(editAreas.filter((a) => a !== gov))
                      : setEditAreas([...editAreas, gov])
                  }
                  className={`text-xs px-2.5 py-1.5 rounded-full border transition-all ${
                    selected
                      ? "bg-accent-500 border-accent-400 text-on-bright font-semibold"
                      : "bg-white/5 border-white/15 text-white/50 hover:bg-white/10"
                  }`}
                >
                  {selected && <Check className="w-2.5 h-2.5 inline me-0.5" />}
                  {ville(gov)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
