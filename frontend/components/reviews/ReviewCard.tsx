"use client";

import { Star } from "lucide-react";
import { formatDate } from "@/lib/format";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

/* -------------------------------------------------------------------------- */
/*  Shared ReviewCard — used by both Client & Transporter profiles (SCALE-T2) */
/* -------------------------------------------------------------------------- */

export interface ReviewData {
  id: number;
  rating: number | null;
  comment: string;
  aspects: Record<string, number>;
  reviewer_name: string;
  reviewer_avatar: string | null;
  is_revealed: boolean;
  created_at: string;
}

interface ReviewCardProps {
  review: ReviewData;
  /** Use 'brand' for transporter profiles, 'amber' for client profiles */
  variant?: "brand" | "amber";
}

export default function ReviewCard({
  review,
  variant = "brand",
}: ReviewCardProps) {
  const { t } = useAppI18n();
  const criteres: Record<string, string> = t.ecrans.avis.criteres;
  const r = review;
  const initials = r.reviewer_name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const dateLabel = (() => {
    try {
      return formatDate(r.created_at, undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return r.created_at;
    }
  })();

  const gradientClass =
    variant === "amber"
      ? "from-amber-500 to-orange-600"
      : "from-brand-600 to-brand-800";

  const pillBg =
    variant === "amber"
      ? "bg-warning-500/10 text-warning-700"
      : "bg-brand-600/5 text-brand-700";

  return (
    <div className="bg-surface rounded-card shadow-card p-5 shadow-sm hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-full ${gradientClass} flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}
          >
            {initials}
          </div>
          <div>
            <p className="text-[14px] font-bold text-ink-900">
              {r.reviewer_name}
            </p>
            <div className="flex items-center gap-0.5 mt-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`w-3.5 h-3.5 ${
                    star <= (r.rating || 0)
                      ? "text-warning-400 fill-warning-400"
                      : "text-neutral-200"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
        <span className="text-xs text-neutral-400">{dateLabel}</span>
      </div>

      {/* Comment */}
      {r.comment && (
        <p className="text-sm text-neutral-600 mb-3 leading-relaxed">
          &ldquo;{r.comment}&rdquo;
        </p>
      )}

      {/* Aspect pills */}
      {r.aspects && Object.entries(r.aspects).some(([, v]) => v && v > 0) && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(r.aspects).map(([key, value]) => {
            if (!value || value === 0) return null;
            return (
              <span
                key={key}
                className={`inline-flex items-center gap-1 px-2.5 py-1 ${pillBg} rounded-lg text-xs font-semibold`}
              >
                {criteres[key] || key}: {value}/5
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
