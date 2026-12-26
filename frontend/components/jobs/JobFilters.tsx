"use client";

import React, { useId } from "react";
import { Filter, MapPin, Truck, Home } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { useVilles } from "@/lib/i18n/textesServeur";

export interface JobFiltersValue {
  job_type: string;
  pickup_governorate: string;
  dropoff_governorate: string;
}

interface JobFiltersProps {
  filters: JobFiltersValue;
  onChange: (filters: JobFiltersValue) => void;
}

export function JobFilters({ filters, onChange }: JobFiltersProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { ville } = useVilles();
  const { t } = useAppI18n();
  const handleChange = (field: keyof JobFiltersValue, value: string) => {
    onChange({ ...filters, [field]: value });
  };

  return (
    <div className="bg-white p-4 rounded-xl shadow-sm border border-neutral-200">
      <div className="flex items-center gap-2 mb-4 text-neutral-900 font-semibold">
        <Filter className="w-5 h-5" />
        <h3>{t.jobsComponents.filters.title}</h3>
      </div>

      <div className="flex flex-col gap-6">
        {/* Type of Service */}
        <div>
          {/* Un groupe de boutons radio se nomme par aria-labelledby, pas
              par un libellé qui ne viserait aucun champ. */}
          <p id={`${uid}-type`} className="label mb-[7px]">
            {t.jobsComponents.filters.serviceType}
          </p>
          <div
            role="radiogroup"
            aria-labelledby={`${uid}-type`}
            className="flex flex-col gap-2"
          >
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="job_type"
                checked={filters.job_type === ""}
                onChange={() => handleChange("job_type", "")}
                className="text-brand-600"
              />
              <span className="text-sm">{t.jobsComponents.filters.all}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="job_type"
                checked={filters.job_type === "TRANSPORT"}
                onChange={() => handleChange("job_type", "TRANSPORT")}
                className="text-brand-600"
              />
              <Truck className="w-4 h-4 text-neutral-500" />
              <span className="text-sm">
                {t.jobsComponents.filters.transport}
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="job_type"
                checked={filters.job_type === "MOVING"}
                onChange={() => handleChange("job_type", "MOVING")}
                className="text-brand-600"
              />
              <Home className="w-4 h-4 text-neutral-500" />
              <span className="text-sm">{t.newJob.moving}</span>
            </label>
          </div>
        </div>

        {/* Location (Governorate) */}
        <div>
          <label htmlFor={`${uid}-depart`} className="label mb-[7px]">
            <MapPin className="inline w-4 h-4 me-1" />
            {t.jobsComponents.filters.pickupGov}
          </label>
          <select
            id={`${uid}-depart`}
            value={filters.pickup_governorate || ""}
            onChange={(e) => handleChange("pickup_governorate", e.target.value)}
            className="w-full p-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-700"
          >
            <option value="">{t.jobsComponents.filters.all}</option>
            <option value="Tunis">{ville("Tunis")}</option>
            <option value="Ariana">{ville("Ariana")}</option>
            <option value="Ben Arous">{ville("Ben Arous")}</option>
            <option value="Manouba">{ville("Manouba")}</option>
            <option value="Sfax">{ville("Sfax")}</option>
            <option value="Sousse">{ville("Sousse")}</option>
            <option value="Monastir">{ville("Monastir")}</option>
            <option value="Nabeul">{ville("Nabeul")}</option>
            {/* Add others as needed */}
          </select>
        </div>

        {/* Budget Range */}
        {/* Placeholder for budget range slider later */}
      </div>
    </div>
  );
}
