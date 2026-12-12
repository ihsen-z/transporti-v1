"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import React from "react";
import { Mail, Phone } from "lucide-react";
import { type TransporterData } from "./transporterProfileTypes";

interface TransporterContactEditorProps {
  editing: boolean;
  t: TransporterData;
  t_i18n: AppTranslationKeys;
  editPhone: string;
  setEditPhone: React.Dispatch<React.SetStateAction<string>>;
  setFormErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  formErrors: Record<string, string>;
}

/** Champs de contact en modification. */
export default function TransporterContactEditor({
  editing,
  t,
  t_i18n,
  editPhone,
  setEditPhone,
  setFormErrors,
  formErrors,
}: TransporterContactEditorProps) {
  return (
    <>
      {editing && (
        <div className="flex flex-wrap gap-2 mt-2">
          <div className="flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-white/50" />
            <span className="px-2 py-1 rounded-lg bg-white/10 text-white/60 text-xs italic">
              {t.email || "—"}
            </span>
            <span className="text-[9px] text-white/30 font-medium">
              {t_i18n.profile.unmodifiable}
            </span>
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-white/50" />
              <input
                value={editPhone}
                onChange={(e) => {
                  setEditPhone(e.target.value);
                  setFormErrors((p) => ({ ...p, phone: "" }));
                }}
                type="tel"
                className={`px-2 py-1 rounded-lg bg-white/15 border text-white text-xs w-36 placeholder:text-white/30 ${formErrors.phone ? "border-red-400" : "border-white/20"}`}
                placeholder="+216 XX XXX XXX"
              />
            </div>
            {formErrors.phone && (
              <span className="text-red-300 text-[10px] mt-0.5 ms-5">
                {formErrors.phone}
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
}
