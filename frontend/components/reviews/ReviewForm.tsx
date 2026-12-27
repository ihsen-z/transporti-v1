"use client";

import React, { useState, useId } from "react";
import { Star, Send, ShieldCheck } from "lucide-react";
import { ApiError, getErrorMessage } from "@/lib/api/client";
import { submitReview } from "@/lib/services/reviews";
import { useToast } from "@/components/ui/Toast";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface ReviewFormProps {
  jobId: number;
  onReviewSubmitted: () => void;
}

export function ReviewForm({ jobId, onReviewSubmitted }: ReviewFormProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { t } = useAppI18n();
  const { showToast } = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [aspects, setAspects] = useState({
    punctuality: 0,
    care: 0,
    communication: 0,
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) {
      showToast("warning", t.ecrans.avis.noteManquante);
      return;
    }

    setLoading(true);

    try {
      await submitReview(jobId, rating, comment, aspects);

      onReviewSubmitted();
      showToast("success", t.ecrans.avis.merci);
    } catch (error: unknown) {
      console.error("Error submitting review:", error);
      const msg =
        (error instanceof ApiError &&
          (error.body?.non_field_errors as string[] | undefined)?.[0]) ||
        (error instanceof ApiError && error.body?.detail) ||
        getErrorMessage(error) ||
        t.ecrans.avis.erreur;
      showToast("error", msg);
    } finally {
      setLoading(false);
    }
  };

  const StarRating = ({
    value,
    onChange,
    size = "md",
  }: {
    value: number;
    onChange: (v: number) => void;
    size?: "sm" | "md";
  }) => (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className={`focus:outline-none transition-colors ${
            star <= value ? "text-warning-400" : "text-neutral-300"
          }`}
        >
          <Star
            className={`${size === "md" ? "w-8 h-8" : "w-5 h-5"} fill-current`}
          />
        </button>
      ))}
    </div>
  );

  return (
    <div className="bg-white p-6 rounded-xl border shadow-sm">
      <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-4">
        {t.ecrans.avis.laisser}
      </h3>

      {/* P1-07: Double-aveugle confidentiality banner */}
      <div className="mb-5 p-3 bg-blue-50 rounded-tile flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
        <p className="text-xs text-blue-700 leading-relaxed">
          <span className="font-semibold">{t.ecrans.avis.confidentiels}</span>{" "}
          {t.ecrans.avis.confidentielsDetail}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Les étoiles sont des boutons : le libellé nomme leur groupe. */}
        <div role="group" aria-labelledby={`${uid}-note`}>
          <p id={`${uid}-note`} className="label mb-[7px]">
            {t.ecrans.avis.noteGlobale}
          </p>
          <StarRating value={rating} onChange={setRating} />
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-neutral-700">
            {t.ecrans.avis.details}
          </p>

          <div className="flex items-center justify-between">
            <span className="text-sm text-neutral-600">
              {t.ecrans.avis.criteres.punctuality}
            </span>
            <StarRating
              value={aspects.punctuality}
              onChange={(v) => setAspects((p) => ({ ...p, punctuality: v }))}
              size="sm"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-neutral-600">
              {t.ecrans.avis.soinAttention}
            </span>
            <StarRating
              value={aspects.care}
              onChange={(v) => setAspects((p) => ({ ...p, care: v }))}
              size="sm"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-neutral-600">
              {t.ecrans.avis.criteres.communication}
            </span>
            <StarRating
              value={aspects.communication}
              onChange={(v) => setAspects((p) => ({ ...p, communication: v }))}
              size="sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor={`${uid}-commentaire`} className="label mb-[7px]">
            {t.ecrans.avis.commentaire}
          </label>
          <textarea
            id={`${uid}-commentaire`}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full p-3 border rounded-xl h-24 focus:ring-2 focus:ring-blue-700 focus:border-brand-600 outline-none"
            placeholder={t.ecrans.avis.placeholder}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            t.ecrans.commun.envoi
          ) : (
            <>
              {t.ecrans.avis.envoyer} <Send className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
