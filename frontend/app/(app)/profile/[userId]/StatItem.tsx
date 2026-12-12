"use client";

import React from "react";

/* -------------------------------------------------------------------------- */
/*  Stat Card                                                                  */
/* -------------------------------------------------------------------------- */

export function StatItem({
  icon: Icon,
  value,
  label,
  color,
}: {
  icon: React.ElementType;
  value: string | number;
  label: string;
  color: string;
}) {
  return (
    <div className="text-center">
      <div
        className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center mx-auto mb-2`}
      >
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-[21px] font-extrabold tracking-heading text-ink-900">
        {value}
      </p>
      <p className="text-[11px] text-neutral-500 mt-0.5 leading-tight">
        {label}
      </p>
    </div>
  );
}
