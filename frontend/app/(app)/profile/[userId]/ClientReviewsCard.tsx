"use client";

import { type Avis as ReviewData } from "@/lib/services/profiles";
import { formatDate } from "@/lib/format";
import { Star, MessageCircle } from "lucide-react";
import type { ClientData } from "./clientProfileTypes";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ClientReviewsCardProps {
  c: ClientData;
  reviews: ReviewData[];
}

/** Avis reçus par le client. */
export default function ClientReviewsCard({
  c,
  reviews,
}: ClientReviewsCardProps) {
  const { t } = useAppI18n();
  return (
    <>
      <div className="bg-surface rounded-card shadow-card p-6 shadow-sm">
        <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-4 flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-warning-500" />
          {t.ecrans.profilClient.avisRecus}
          {c.review_count > 0 && (
            <span className="ms-auto text-sm font-medium text-neutral-400">
              {c.review_count} {t.profile.reviews}
            </span>
          )}
        </h3>
        {reviews.length > 0 ? (
          <div className="flex flex-col gap-4">
            {reviews.slice(0, 5).map((r) => {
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
              return (
                <div
                  key={r.id}
                  className="border border-line rounded-xl p-4 hover:shadow-sm transition-shadow"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-700 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                        {initials}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-neutral-800">
                          {r.reviewer_name}
                        </p>
                        <div className="flex items-center gap-0.5 mt-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-3 h-3 ${
                                star <= (r.rating || 0)
                                  ? "text-warning-400 fill-warning-400"
                                  : "text-neutral-200"
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs text-neutral-400">
                      {dateLabel}
                    </span>
                  </div>
                  {r.comment && (
                    <p className="text-sm text-neutral-600 leading-relaxed ms-12">
                      &ldquo;{r.comment}&rdquo;
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8">
            <MessageCircle className="w-8 h-8 text-neutral-200 mx-auto mb-2" />
            <p className="text-sm text-neutral-400">
              {t.ecrans.profilClient.aucunAvisEncore}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
