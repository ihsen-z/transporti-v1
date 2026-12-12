"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import React from "react";

interface TransporterNameFieldProps {
  editing: boolean;
  editFirstName: string;
  setEditFirstName: React.Dispatch<React.SetStateAction<string>>;
  setFormErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  formErrors: Record<string, string>;
  t_i18n: AppTranslationKeys;
  editLastName: string;
  setEditLastName: React.Dispatch<React.SetStateAction<string>>;
  fullName: string;
}

/** Nom affiché, ou champs prénom et nom en modification. */
export default function TransporterNameField({
  editing,
  editFirstName,
  setEditFirstName,
  setFormErrors,
  formErrors,
  t_i18n,
  editLastName,
  setEditLastName,
  fullName,
}: TransporterNameFieldProps) {
  return (
    <>
      {editing ? (
        <div className="flex flex-col gap-1">
          <div className="flex gap-2">
            <div className="flex flex-col">
              <input
                value={editFirstName}
                onChange={(e) => {
                  setEditFirstName(e.target.value);
                  setFormErrors((p) => ({ ...p, first_name: "" }));
                }}
                className={`px-2 py-1 rounded-lg bg-white/20 border text-white text-sm font-bold w-28 placeholder:text-white/40 ${formErrors.first_name ? "border-red-400" : "border-white/30"}`}
                placeholder={t_i18n.profile.firstName}
              />
              {formErrors.first_name && (
                <span className="text-red-300 text-[10px] mt-0.5">
                  {formErrors.first_name}
                </span>
              )}
            </div>
            <div className="flex flex-col">
              <input
                value={editLastName}
                onChange={(e) => {
                  setEditLastName(e.target.value);
                  setFormErrors((p) => ({ ...p, last_name: "" }));
                }}
                className={`px-2 py-1 rounded-lg bg-white/20 border text-white text-sm font-bold w-28 placeholder:text-white/40 ${formErrors.last_name ? "border-red-400" : "border-white/30"}`}
                placeholder={t_i18n.profile.lastName}
              />
              {formErrors.last_name && (
                <span className="text-red-300 text-[10px] mt-0.5">
                  {formErrors.last_name}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <h2 className="text-xl font-bold text-white truncate">{fullName}</h2>
      )}
    </>
  );
}
