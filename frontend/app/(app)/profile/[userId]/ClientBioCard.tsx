"use client";

import React from "react";
import { MapPin, FileText } from "lucide-react";
import type { ClientData } from "./clientProfileTypes";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ClientBioCardProps {
  editing: boolean;
  editBio: string;
  setEditBio: React.Dispatch<React.SetStateAction<string>>;
  editAddress: string;
  setEditAddress: React.Dispatch<React.SetStateAction<string>>;
  c: ClientData;
}

/** Présentation libre du client. */
export default function ClientBioCard({
  editing,
  editBio,
  setEditBio,
  editAddress,
  setEditAddress,
  c,
}: ClientBioCardProps) {
  const { t } = useAppI18n();
  return (
    <>
      <div className="bg-surface rounded-card shadow-card p-6 shadow-sm">
        <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-3 flex items-center gap-2">
          <FileText className="w-5 h-5 text-warning-500" />
          {t.profile.about}
        </h3>
        {editing ? (
          <div className="flex flex-col gap-3">
            <textarea
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              rows={3}
              placeholder={t.ecrans.profilClient.bioPlaceholder}
              className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 transition-all resize-none text-sm"
            />
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-neutral-400" />
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder={t.ecrans.profilClient.adresseVille}
                className="flex-1 px-3 py-2 rounded-lg border border-neutral-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 transition-all text-sm"
              />
            </div>
          </div>
        ) : (
          <p className="text-neutral-600 text-sm leading-relaxed">
            {c.bio || t.ecrans.profilClient.sansDescription}
          </p>
        )}
      </div>
    </>
  );
}
