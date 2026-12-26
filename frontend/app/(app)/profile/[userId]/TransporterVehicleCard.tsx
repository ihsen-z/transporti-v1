"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import React, { useId } from "react";
import Image from "next/image";
import { getMediaUrl } from "@/lib/imageUtils";
import { Truck as TruckIcon, ShieldCheck, Weight, Camera } from "lucide-react";
import { type TransporterData, VEHICLE_TYPES } from "./transporterProfileTypes";

interface TransporterVehicleCardProps {
  t_i18n: AppTranslationKeys;
  editing: boolean;
  editVehiclePhotos: string[];
  t: TransporterData;
  vehicleInputRef: React.RefObject<HTMLInputElement>;
  handleVehicleFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  editVehicleType: string;
  setEditVehicleType: React.Dispatch<React.SetStateAction<string>>;
  editCapacity: string;
  setEditCapacity: React.Dispatch<React.SetStateAction<string>>;
  isInsured: boolean | "" | undefined;
}

/** Véhicule, capacité et photos. */
export default function TransporterVehicleCard({
  t_i18n,
  editing,
  editVehiclePhotos,
  t,
  vehicleInputRef,
  handleVehicleFileSelect,
  editVehicleType,
  setEditVehicleType,
  editCapacity,
  setEditCapacity,
  isInsured,
}: TransporterVehicleCardProps) {
  const typesVehicule: Record<string, string> = t_i18n.ecrans.typesVehicule;
  // Relie le voile « changer la photo » au sélecteur de fichier masqué :
  // sans ce lien, le libellé ne visait aucun champ et le clic ne faisait rien.
  const photoInputId = useId();
  return (
    <>
      <div className="bg-surface rounded-card shadow-card overflow-hidden shadow-sm">
        {/* Header — navy gradient */}
        <div className="px-5 py-3 bg-band">
          <h3 className="text-sm font-bold text-white tracking-wide">
            {t_i18n.profile.vehicle}
          </h3>
        </div>

        {/* Vehicle photo or placeholder — clickable in edit mode */}
        {(() => {
          const photoUrl = editing
            ? editVehiclePhotos.length > 0
              ? editVehiclePhotos[0]
              : null
            : t.vehicle_photos && t.vehicle_photos.length > 0
              ? t.vehicle_photos[0]
              : null;

          return photoUrl ? (
            <div
              className={`aspect-video bg-neutral-100 overflow-hidden relative ${editing ? "group" : ""}`}
            >
              <Image
                src={getMediaUrl(photoUrl)}
                alt={t_i18n.profile.vehicle}
                fill
                sizes="(max-width: 768px) 100vw, 640px"
                className="object-cover"
              />
              {editing && (
                <label
                  htmlFor={photoInputId}
                  className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-neutral-50 group-hover:text-neutral-200" />
                  <span className="text-xs font-medium text-neutral-50 mt-1">
                    {t_i18n.profile.changePhoto}
                  </span>
                </label>
              )}
            </div>
          ) : !editing ? (
            // Hors modification, personne ne peut ajouter de photo ici : on
            // le dit simplement, sans inviter à cliquer.
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
              <Camera className="w-8 h-8 text-neutral-300 mb-2" />
              <p className="text-sm font-medium text-neutral-500">
                {t_i18n.profile.noVehiclePhoto}
              </p>
            </div>
          ) : (
            <div
              className="w-full h-full flex flex-col items-center justify-center p-6 text-center group cursor-pointer hover:bg-neutral-50 transition-colors"
              onClick={() => vehicleInputRef.current?.click()}
            >
              <Camera className="w-8 h-8 text-neutral-300 mb-2 group-hover:text-brand-500 transition-colors" />
              <p className="text-sm font-medium text-neutral-500 group-hover:text-brand-600">
                {t_i18n.profile.clickToAddPhoto}
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                JPEG, PNG (Max 5MB)
              </p>
            </div>
          );
        })()}
        <input
          id={photoInputId}
          ref={vehicleInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleVehicleFileSelect}
        />

        {/* Vehicle details */}
        <div className="p-5 flex flex-col gap-4 border-t border-line">
          {/* Type */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-600/8 flex items-center justify-center flex-shrink-0">
              <TruckIcon className="w-4 h-4 text-brand-600" />
            </div>
            <div className="flex-1">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-neutral-400">
                {t_i18n.profile.vehicleType}
              </p>
              {editing ? (
                <select
                  value={editVehicleType}
                  onChange={(e) => setEditVehicleType(e.target.value)}
                  className="mt-1 field h-11 min-h-[44px]"
                >
                  <option value="">{t_i18n.profile.select}</option>
                  {VEHICLE_TYPES.map((vt) => (
                    <option key={vt} value={vt}>
                      {typesVehicule[vt] ?? vt}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-[14px] font-bold text-ink-900">
                  {t.vehicle_type
                    ? (typesVehicule[t.vehicle_type] ?? t.vehicle_type)
                    : t_i18n.profile.notSpecified}
                </p>
              )}
            </div>
          </div>

          {/* Capacity */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-accent-500/8 flex items-center justify-center flex-shrink-0">
              <Weight className="w-4 h-4 text-accent-600" />
            </div>
            <div className="flex-1">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-neutral-400">
                {t_i18n.profile.capacity}
              </p>
              {editing ? (
                <div className="flex items-center gap-1 mt-1">
                  <input
                    type="number"
                    value={editCapacity}
                    onChange={(e) => setEditCapacity(e.target.value)}
                    placeholder="ex: 3500"
                    className="w-24 px-2 py-1.5 border border-neutral-200 rounded-lg text-[14px] font-bold text-ink-900"
                  />
                  <span className="text-sm text-neutral-500">kg</span>
                </div>
              ) : (
                <p className="text-[14px] font-bold text-ink-900">
                  {t.vehicle_capacity_kg
                    ? `${t.vehicle_capacity_kg.toLocaleString()} kg`
                    : t_i18n.profile.notSpecified}
                </p>
              )}
            </div>
          </div>

          {/* Insurance */}
          {t.insurance_valid_until && (
            <div className="flex items-center gap-3">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isInsured ? "bg-accent-500/8" : "bg-error-500/8"}`}
              >
                <ShieldCheck
                  className={`w-4 h-4 ${isInsured ? "text-accent-600" : "text-error-600"}`}
                />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-semibold text-neutral-400">
                  {t_i18n.profile.insurance}
                </p>
                <p
                  className={`text-sm font-semibold ${isInsured ? "text-accent-600" : "text-error-600"}`}
                >
                  {isInsured
                    ? t_i18n.profile.insuranceValid
                    : t_i18n.profile.insuranceExpired}{" "}
                  — {t_i18n.profile.insuranceUntil}{" "}
                  {new Date(t.insurance_valid_until).toLocaleDateString(
                    t_i18n.locale === "ar" ? "ar-TN" : "fr-TN",
                    {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    },
                  )}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
