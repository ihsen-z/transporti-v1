"use client";

import React from "react";
import Image from "next/image";
import { getMediaUrl } from "@/lib/imageUtils";
import {
  Loader2,
  Camera,
  Mail,
  Phone,
  MapPin,
  Calendar,
  User as UserIcon,
} from "lucide-react";
import type { ClientData } from "./clientProfileTypes";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { useVilles } from "@/lib/i18n/textesServeur";

interface ClientHeroCardProps {
  avatarSrc: string | null | undefined;
  fullName: string;
  initials: string;
  editing: boolean;
  avatarInputRef: React.RefObject<HTMLInputElement>;
  avatarUploading: boolean;
  editFirstName: string;
  setEditFirstName: React.Dispatch<React.SetStateAction<string>>;
  editLastName: string;
  setEditLastName: React.Dispatch<React.SetStateAction<string>>;
  c: ClientData;
  editPhone: string;
  setEditPhone: React.Dispatch<React.SetStateAction<string>>;
  formErrors: Record<string, string>;
  joinDate: string;
}

/** Carte d'identité du client, en lecture ou en modification. */
export default function ClientHeroCard({
  avatarSrc,
  fullName,
  initials,
  editing,
  avatarInputRef,
  avatarUploading,
  editFirstName,
  setEditFirstName,
  editLastName,
  setEditLastName,
  c,
  editPhone,
  setEditPhone,
  formErrors,
  joinDate,
}: ClientHeroCardProps) {
  const { t } = useAppI18n();
  const { ville } = useVilles();
  return (
    <>
      <div className="relative rounded-2xl overflow-hidden shadow-xl">
        <div className="bg-blue-800 p-8 text-white relative">
          {/* Decorative circles */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />

          <div className="relative z-10 flex items-start gap-6">
            {/* Avatar */}
            <div className="relative group flex-shrink-0">
              {avatarSrc ? (
                <Image
                  src={getMediaUrl(avatarSrc)}
                  alt={fullName}
                  width={96}
                  height={96}
                  className="w-24 h-24 rounded-full object-cover border-4 border-white/30 shadow-lg"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-white/20 flex items-center justify-center text-3xl font-bold border-4 border-white/30 shadow-lg">
                  {initials}
                </div>
              )}
              {editing && (
                <button
                  onClick={() => avatarInputRef.current?.click()}
                  className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                >
                  {avatarUploading ? (
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  ) : (
                    <Camera className="w-6 h-6 text-white" />
                  )}
                </button>
              )}
            </div>

            {/* User Info */}
            <div className="flex-1 min-w-0">
              {editing ? (
                <div className="flex gap-3 mb-3">
                  <input
                    type="text"
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    placeholder={t.profile.firstName}
                    className="flex-1 px-3 py-2 rounded-lg bg-white/20 text-white placeholder-white/60 border border-white/30 focus:outline-none focus:ring-2 focus:ring-white/50 text-lg font-bold"
                  />
                  <input
                    type="text"
                    value={editLastName}
                    onChange={(e) => setEditLastName(e.target.value)}
                    placeholder={t.profile.lastName}
                    className="flex-1 px-3 py-2 rounded-lg bg-white/20 text-white placeholder-white/60 border border-white/30 focus:outline-none focus:ring-2 focus:ring-white/50 text-lg font-bold"
                  />
                </div>
              ) : (
                <h2 className="text-2xl font-bold mb-1 truncate">{fullName}</h2>
              )}

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-sm font-medium mb-3">
                <UserIcon className="w-3.5 h-3.5" />
                {t.ecrans.commun.client}
              </span>

              {/* Contact Info */}
              <div className="flex flex-wrap gap-4 text-sm text-white/80 mt-2">
                {editing ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-4 h-4 flex-shrink-0" />
                      <span className="text-sm text-white/70">{c.email}</span>
                      <span className="text-[10px] bg-white/15 px-1.5 py-0.5 rounded text-white/50">
                        {t.profile.unmodifiable}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-4 h-4 flex-shrink-0" />
                      <input
                        type="tel"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="+21612345678"
                        className={`bg-white/20 px-2 py-1 rounded border text-white placeholder-white/60 text-sm focus:outline-none focus:ring-1 focus:ring-white/50 ${formErrors.phone ? "border-error-300" : "border-white/30"}`}
                      />
                    </div>
                    {formErrors.phone && (
                      <p className="text-xs text-red-200 mt-1">
                        {formErrors.phone}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    {c.email && (
                      <span className="flex items-center gap-1.5">
                        <Mail className="w-4 h-4" />
                        {c.email}
                      </span>
                    )}
                    {c.phone && (
                      <span className="flex items-center gap-1.5">
                        <Phone className="w-4 h-4" />
                        <bdi dir="ltr">{c.phone}</bdi>
                      </span>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center gap-4 text-sm text-white/70 mt-2">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  {t.profile.memberSince} {joinDate}
                </span>
                {c.address_summary && !editing && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4" />
                    {ville(c.address_summary)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
