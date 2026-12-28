"use client";

import { Phone } from "lucide-react";
import { interpolate } from "@/lib/i18n/interpolate";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface CallLinkProps {
  name: string;
  phone?: string | null;
  testId: string;
}

/** Numéro de l'autre partie : un appui ouvre l'appel, sur téléphone. */
export function CallLink({ name, phone, testId }: CallLinkProps) {
  const { t } = useAppI18n();
  if (!phone) return null;

  return (
    <a
      href={`tel:${phone}`}
      data-testid={testId}
      aria-label={`${interpolate(t.jobDetail.callPerson, { name })} — ${phone}`}
      className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-field border border-brand-600/20 text-sm font-semibold text-brand-600 transition-colors hover:bg-brand-600/5"
    >
      <Phone className="h-4 w-4" aria-hidden />
      <span dir="ltr">{phone}</span>
    </a>
  );
}
