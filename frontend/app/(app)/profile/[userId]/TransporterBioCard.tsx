"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import React from "react";
import { type TransporterData } from "./transporterProfileTypes";

interface TransporterBioCardProps {
  t_i18n: AppTranslationKeys;
  editing: boolean;
  editBio: string;
  setEditBio: React.Dispatch<React.SetStateAction<string>>;
  t: TransporterData;
}

/** Présentation libre du transporteur. */
export default function TransporterBioCard({
  t_i18n,
  editing,
  editBio,
  setEditBio,
  t,
}: TransporterBioCardProps) {
  return (
    <>
      <div className="bg-surface rounded-card shadow-card overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-line">
          <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900">
            {t_i18n.profile.about}
          </h3>
        </div>
        <div className="p-5">
          {editing ? (
            <div className="flex flex-col gap-1">
              <textarea
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                maxLength={500}
                rows={4}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-sm text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 resize-none"
                placeholder={t_i18n.profile.aboutPlaceholder}
              />
              <p className="text-end text-[10px] text-neutral-400">
                {editBio.length}/500
              </p>
            </div>
          ) : (
            <p className="text-sm text-neutral-600 leading-relaxed">
              {t.bio || (
                <span className="italic text-neutral-400">
                  {t_i18n.profile.noInfo}
                </span>
              )}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
