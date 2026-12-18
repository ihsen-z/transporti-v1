"use client";

import React from "react";
import { Phone, Mail, Lock, ShieldCheck } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";

/* -------------------------------------------------------------------------- */
/*  ContactReveal — Shows contact info only after booking is confirmed        */
/* -------------------------------------------------------------------------- */

interface ContactRevealProps {
  isBookingConfirmed: boolean;
  phone?: string;
  email?: string;
  name?: string;
}

export function ContactReveal({
  isBookingConfirmed,
  phone,
  email,
  name,
}: ContactRevealProps) {
  const { t } = useAppI18n();
  if (!isBookingConfirmed) {
    return (
      <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 flex items-center gap-3">
        <Lock className="w-5 h-5 text-neutral-400 flex-shrink-0" />
        <div>
          <p className="text-sm font-medium text-neutral-600">
            {t.ecrans.contact.protege}
          </p>
          <p className="text-xs text-neutral-400 mt-0.5">
            {t.ecrans.contact.protegeDetail}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-green-50 rounded-tile p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2 mb-2">
        <ShieldCheck className="w-5 h-5 text-green-600" />
        <p className="text-sm font-semibold text-green-800">
          {name
            ? interpolate(t.ecrans.contact.de, { nom: name })
            : t.ecrans.contact.deVotreContact}
        </p>
      </div>

      {phone && (
        <a
          href={`tel:${phone}`}
          className="flex items-center gap-3 p-3 bg-surface rounded-chip border border-green-200 hover:bg-green-50 transition-colors"
        >
          <Phone className="w-4 h-4 text-green-600" />
          <span className="text-sm font-medium text-neutral-800">
            <bdi dir="ltr">{phone}</bdi>
          </span>
        </a>
      )}

      {email && (
        <a
          href={`mailto:${email}`}
          className="flex items-center gap-3 p-3 bg-surface rounded-chip border border-green-200 hover:bg-green-50 transition-colors"
        >
          <Mail className="w-4 h-4 text-green-600" />
          <span className="text-sm font-medium text-neutral-800">{email}</span>
        </a>
      )}
    </div>
  );
}
