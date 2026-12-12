"use client";

import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { MessageSquare } from "lucide-react";
import ReviewCard from "@/components/reviews/ReviewCard";
import type { ReviewData } from "@/components/reviews/ReviewCard";

interface TransporterReviewsCardProps {
  t_i18n: AppTranslationKeys;
  visibleReviews: ReviewData[];
}

/** Avis laissés par les clients. */
export default function TransporterReviewsCard({
  t_i18n,
  visibleReviews,
}: TransporterReviewsCardProps) {
  return (
    <>
      <div className="bg-surface rounded-card shadow-card overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900">
            {t_i18n.profile.reviewsTitle}
          </h3>
          <span className="text-xs font-semibold bg-brand-600 text-white px-3 py-1 rounded-full">
            {visibleReviews.length} {t_i18n.profile.reviews}
          </span>
        </div>

        <div className="p-4 flex flex-col gap-3">
          {visibleReviews.length === 0 ? (
            <div className="text-center py-10">
              <MessageSquare className="w-10 h-10 text-neutral-300 mx-auto mb-2" />
              <p className="text-sm text-neutral-400">
                {t_i18n.profile.noReviews}
              </p>
            </div>
          ) : (
            <>
              {visibleReviews.slice(0, 5).map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
              {visibleReviews.length > 5 && (
                <div className="text-center pt-2">
                  <button
                    className="text-sm text-brand-600 font-semibold hover:underline"
                    onClick={() => {}}
                  >
                    {t_i18n.common.seeMore} ({visibleReviews.length})
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
