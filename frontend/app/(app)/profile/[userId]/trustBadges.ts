import { Award, ShieldCheck, Star, Zap } from "lucide-react";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { TransporterData } from "./transporterProfileTypes";

/** Badges affichés sous la carte du transporteur, calculés à partir de ses chiffres. */
export function buildTrustBadges(
  t: TransporterData,
  t_i18n: AppTranslationKeys,
) {
  const trustBadges = [];
  if (t.is_verified) {
    trustBadges.push({
      icon: ShieldCheck,
      label: t_i18n.profile.verifiedIdentity,
      color: "bg-green-50 border-green-200 text-green-700",
    });
  }
  if (t.rating >= 4.5) {
    trustBadges.push({
      icon: Star,
      label: t_i18n.ecrans.profilClient.topNote,
      color: "bg-warning-50 border-warning-200 text-warning-700",
    });
  }
  if ((t.completion_rate || 0) >= 90) {
    trustBadges.push({
      icon: Award,
      label: t_i18n.profile.excellentService,
      color: "bg-blue-50 border-blue-200 text-blue-700",
    });
  }
  if ((t.total_jobs_completed || 0) >= 10) {
    trustBadges.push({
      icon: Zap,
      label: t_i18n.profile.highlyReliable,
      color: "bg-blue-50 border-blue-200 text-blue-700",
    });
  }
  // Fill with defaults if not enough badges
  if (!t.is_verified) {
    trustBadges.push({
      icon: ShieldCheck,
      label: t_i18n.profile.verifiedIdentity,
      color: "bg-neutral-50 border-neutral-200 text-neutral-400",
    });
  }
  return trustBadges;
}
