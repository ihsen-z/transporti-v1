"use client";

import { MapPin, Calendar, Star } from "lucide-react";
import type { ClientData } from "./clientProfileTypes";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";
import { useVilles } from "@/lib/i18n/textesServeur";

interface ClientMemberCardProps {
  joinDate: string;
  c: ClientData;
}

/** Ancienneté et informations de membre. */
export default function ClientMemberCard({
  joinDate,
  c,
}: ClientMemberCardProps) {
  const { t } = useAppI18n();
  const { ville } = useVilles();
  return (
    <>
      <div className="bg-surface rounded-card shadow-card p-6 shadow-sm">
        <h3 className="text-[15.5px] font-bold text-ink-900 mb-4">
          {t.ecrans.profilClient.informations}
        </h3>
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 text-sm">
            <Calendar className="w-4 h-4 text-neutral-400" />
            <div>
              <p className="text-neutral-500 text-xs">
                {t.profile.memberSince}
              </p>
              <p className="font-medium text-neutral-800">{joinDate}</p>
            </div>
          </div>
          {c.address_summary && (
            <div className="flex items-center gap-3 text-sm">
              <MapPin className="w-4 h-4 text-neutral-400" />
              <div>
                <p className="text-neutral-500 text-xs">
                  {t.ecrans.profilClient.localisation}
                </p>
                <p className="font-medium text-neutral-800">
                  {ville(c.address_summary)}
                </p>
              </div>
            </div>
          )}
          <div className="flex items-center gap-3 text-sm">
            <Star className="w-4 h-4 text-neutral-400" />
            <div>
              <p className="text-neutral-500 text-xs">
                {t.ecrans.profilClient.evaluations}
              </p>
              <p className="font-medium text-neutral-800">
                {c.review_count > 0
                  ? interpolate(t.ecrans.profilClient.noteAvis, {
                      note: c.rating,
                      n: c.review_count,
                    })
                  : t.ecrans.profilClient.aucunAvis}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
