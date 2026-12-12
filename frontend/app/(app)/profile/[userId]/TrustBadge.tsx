"use client";

import React from "react";
import { Sparkles } from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Trust Badge                                                                */
/* -------------------------------------------------------------------------- */

export function TrustBadge({
  icon: Icon,
  label,
  color,
}: {
  icon: React.ElementType;
  label: string;
  color: string;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-2 px-4 py-3 rounded-xl border ${color} transition-all`}
    >
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 flex-shrink-0" />
        <span className="text-sm font-semibold">{label}</span>
      </div>
      <Sparkles className="w-3.5 h-3.5 opacity-40" />
    </div>
  );
}
