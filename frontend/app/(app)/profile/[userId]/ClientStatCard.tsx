"use client";

import React from "react";

/* -------------------------------------------------------------------------- */
/*  Stat Card — warm themed                                                    */
/* -------------------------------------------------------------------------- */

export function ClientStatCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  accent: string;
}) {
  return (
    <div className="bg-surface rounded-card shadow-card p-5 hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
      <div
        className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 ${accent}`}
      >
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-[21px] font-extrabold tracking-heading text-ink-900">
        {value}
      </p>
      <p className="text-sm text-neutral-500 mt-0.5">{label}</p>
    </div>
  );
}
