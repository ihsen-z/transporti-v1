"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import React from "react";

import { Star, BadgeCheck, MapPin, Calendar, Mail, Phone } from "lucide-react";
import { type TransporterData } from "./transporterProfileTypes";
import TransporterAvatar from "./TransporterAvatar";
import TransporterNameField from "./TransporterNameField";
import TransporterContactEditor from "./TransporterContactEditor";
import ServiceAreasEditor from "./ServiceAreasEditor";
import SpecializationsTags from "./SpecializationsTags";
import { useVilles } from "@/lib/i18n/textesServeur";

interface TransporterHeroCardProps {
  t: TransporterData;
  t_i18n: AppTranslationKeys;
  editing: boolean;
  avatarInputRef: React.RefObject<HTMLInputElement>;
  editAvatarUrl: string | null;
  fullName: string;
  initials: string;
  avatarUploading: boolean;
  handleAvatarFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  editFirstName: string;
  setEditFirstName: React.Dispatch<React.SetStateAction<string>>;
  setFormErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  formErrors: Record<string, string>;
  editLastName: string;
  setEditLastName: React.Dispatch<React.SetStateAction<string>>;
  editPhone: string;
  setEditPhone: React.Dispatch<React.SetStateAction<string>>;
  editAreas: string[];
  setEditAreas: React.Dispatch<React.SetStateAction<string[]>>;
  editSpecs: string[];
  setEditSpecs: React.Dispatch<React.SetStateAction<string[]>>;
  newSpec: string;
  setNewSpec: React.Dispatch<React.SetStateAction<string>>;
}

/** Carte d'identité du transporteur, en lecture ou en modification. */
export default function TransporterHeroCard({
  t,
  t_i18n,
  editing,
  avatarInputRef,
  editAvatarUrl,
  fullName,
  initials,
  avatarUploading,
  handleAvatarFileSelect,
  editFirstName,
  setEditFirstName,
  setFormErrors,
  formErrors,
  editLastName,
  setEditLastName,
  editPhone,
  setEditPhone,
  editAreas,
  setEditAreas,
  editSpecs,
  setEditSpecs,
  newSpec,
  setNewSpec,
}: TransporterHeroCardProps) {
  const { ville } = useVilles();
  return (
    <>
      <div className="rounded-2xl overflow-hidden shadow-lg border border-line">
        {/* Navy gradient hero with profile info */}
        <div className="bg-band px-6 pt-6 pb-6 relative overflow-hidden">
          {/* Decorative orbs */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-accent-500/10 rounded-full translate-y-1/2 -translate-x-1/2" />

          {/* Verified badge */}
          {t.is_verified && (
            <div className="absolute top-4 end-4 flex items-center gap-1.5 bg-accent-500 text-on-bright text-xs font-semibold px-3 py-1.5 rounded-full shadow-lg z-10">
              <BadgeCheck className="w-3.5 h-3.5" />
              {t_i18n.profile.verified}
            </div>
          )}

          <div className="relative z-10 flex flex-col items-center sm:flex-row sm:items-center gap-5">
            {/* Avatar — clickable in edit mode */}
            <TransporterAvatar
              editing={editing}
              avatarInputRef={avatarInputRef}
              editAvatarUrl={editAvatarUrl}
              t={t}
              fullName={fullName}
              initials={initials}
              avatarUploading={avatarUploading}
              handleAvatarFileSelect={handleAvatarFileSelect}
            />

            <div className="min-w-0 flex-1">
              {/* Name */}
              <TransporterNameField
                editing={editing}
                editFirstName={editFirstName}
                setEditFirstName={setEditFirstName}
                setFormErrors={setFormErrors}
                formErrors={formErrors}
                t_i18n={t_i18n}
                editLastName={editLastName}
                setEditLastName={setEditLastName}
                fullName={fullName}
              />

              {/* Email / Phone in edit mode */}
              <TransporterContactEditor
                editing={editing}
                t={t}
                t_i18n={t_i18n}
                editPhone={editPhone}
                setEditPhone={setEditPhone}
                setFormErrors={setFormErrors}
                formErrors={formErrors}
              />

              {/* Email / Phone display in view mode */}
              {!editing && (t.email || t.phone) && (
                <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-white/50">
                  {t.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {t.email}
                    </span>
                  )}
                  {t.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      <bdi dir="ltr">{t.phone}</bdi>
                    </span>
                  )}
                </div>
              )}

              {/* Rating */}
              <div className="flex items-center gap-2 mt-1">
                <Star className="w-4 h-4 text-warning-400 fill-warning-400" />
                <span className="text-sm font-bold text-white">
                  {t.rating.toFixed(1)}
                </span>
                <span className="text-sm text-white/60">
                  ({t.review_count} {t_i18n.profile.reviews})
                </span>
              </div>

              {/* Trust Score bar */}
              <div className="mt-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-semibold text-white/50 uppercase tracking-wider">
                    {t_i18n.profile.trustScore}
                  </span>
                  <span className="text-sm font-bold text-white">
                    {t.trust_score}/100
                  </span>
                </div>
                <div className="w-full bg-white/15 rounded-full h-2 overflow-hidden">
                  <div
                    className="h-2 rounded-full transition-all duration-1000 ease-out"
                    style={{
                      width: `${t.trust_score}%`,
                      background:
                        t.trust_score >= 80
                          ? "linear-gradient(90deg, #22C55E, #4ADE80)"
                          : t.trust_score >= 50
                            ? "linear-gradient(90deg, #F59E0B, #FBBF24)"
                            : "linear-gradient(90deg, #EF4444, #F87171)",
                    }}
                  />
                </div>
              </div>

              {/* Member since + locations */}
              <div className="flex flex-wrap items-center gap-3 mt-3 text-sm text-white/60">
                <div className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {t_i18n.profile.memberSince}{" "}
                  {new Date(t.joined_at).toLocaleDateString(
                    t_i18n.locale === "ar" ? "ar-TN" : "fr-TN",
                    {
                      month: "long",
                      year: "numeric",
                    },
                  )}
                </div>
                {editing ? (
                  <div className="flex items-center gap-1 text-accent-300">
                    <MapPin className="w-3.5 h-3.5" />
                    <span className="text-xs font-medium">
                      {editAreas.length > 0
                        ? editAreas.join(", ")
                        : t_i18n.profile.noZones}
                    </span>
                  </div>
                ) : (
                  t.service_areas.length > 0 && (
                    <div className="flex items-center gap-1 text-accent-300">
                      <MapPin className="w-3.5 h-3.5" />
                      <span className="font-medium">
                        {t.service_areas.slice(0, 3).map(ville).join(", ")}
                        {t.service_areas.length > 3 &&
                          ` +${t.service_areas.length - 3}`}
                      </span>
                    </div>
                  )
                )}
              </div>

              {/* Service areas editor (when editing, show below member date) */}
              <ServiceAreasEditor
                editing={editing}
                t_i18n={t_i18n}
                editAreas={editAreas}
                setEditAreas={setEditAreas}
              />
            </div>
          </div>

          {/* Specializations tags */}
          <SpecializationsTags
            editing={editing}
            t_i18n={t_i18n}
            editSpecs={editSpecs}
            setEditSpecs={setEditSpecs}
            newSpec={newSpec}
            setNewSpec={setNewSpec}
            t={t}
          />
        </div>
      </div>
    </>
  );
}
