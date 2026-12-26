"use client";

import React, { useState, useEffect, useId } from "react";
import { ApiError } from "@/lib/api/client";
import {
  createDispute,
  getDisputableJobs,
  type TransportEligible as UserJob,
} from "@/lib/services/disputes";
import { useToast } from "@/components/ui/Toast";
import { Plus, Scale, Loader2, X, MapPin } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { getJobTypeLabels, getReasonLabels } from "./disputeLabels";
import { useVilles } from "@/lib/i18n/textesServeur";
import { Modal } from "@/components/ui/Modal";

/* -------------------------------------------------------------------------- */
/*  Create Dispute Modal — Premium + Connected                                */
/* -------------------------------------------------------------------------- */

export function CreateDisputeModal({
  onClose,
  onCreated,
  missionInitiale = null,
}: {
  onClose: () => void;
  onCreated: () => void;
  /** Mission déjà choisie, quand on arrive depuis son détail. */
  missionInitiale?: number | null;
}) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { ville } = useVilles();
  const { t: allT } = useAppI18n();
  const t = allT.disputes;
  const { showToast } = useToast();
  const [selectedJobId, setSelectedJobId] = useState(
    missionInitiale ? String(missionInitiale) : "",
  );
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [userJobs, setUserJobs] = useState<UserJob[]>([]);

  // ✅ P0-03: Fetch only the user's own jobs
  useEffect(() => {
    const fetchUserJobs = async () => {
      setLoadingJobs(true);
      try {
        setUserJobs(await getDisputableJobs());
      } catch (err) {
        console.error("Failed to fetch jobs:", err);
      } finally {
        setLoadingJobs(false);
      }
    };
    fetchUserJobs();
  }, []);

  const selectedJob = userJobs.find((j) => j.id === parseInt(selectedJobId));
  const descriptionLength = description.trim().length;
  const isDescriptionValid = descriptionLength >= 20;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJobId || !reason || !isDescriptionValid) return;

    setSubmitting(true);
    try {
      // ✅ P0-01: Send job_id (not job)
      // ✅ P0-02: reason codes aligned with backend
      await createDispute(
        parseInt(selectedJobId, 10),
        reason,
        description.trim(),
      );
      showToast("success", t.disputeCreated);
      onCreated();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.body) {
        const msgs = Object.values(err.body).flat();
        const msg = String(msgs[0] || "");
        // ✅ P2-06: Translate common backend errors
        if (msg.includes("already has an active dispute")) {
          showToast("error", t.alreadyHasDispute);
        } else if (msg.includes("not a participant")) {
          showToast("error", t.notParticipant);
        } else {
          showToast("error", msg || t.createError);
        }
      } else {
        showToast("error", t.networkError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    // Le composant n'est monté que lorsque la fenêtre est ouverte : `open`
    // vaut donc toujours vrai. `bare` garde le bandeau et le pied d'origine.
    <Modal
      open
      title={t.openDisputeTitle}
      onClose={onClose}
      closeDisabled={submitting}
      size="lg"
      bare
    >
      <>
        {/* Header */}
        <div className="bg-band px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3 text-white">
            <div className="w-10 h-10 bg-white/15 rounded-xl flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">{t.openDisputeTitle}</h2>
              <p className="text-white/70 text-xs">{t.openDisputeSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={allT.common.close}
            className="text-white/70 hover:text-white transition-colors p-1.5 hover:bg-white/10 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
          {/* ✅ P0-03: Dropdown with user's own jobs */}
          <div>
            <label
              htmlFor={`${uid}-mission`}
              className="block text-sm font-medium text-neutral-700 mb-1.5"
            >
              {t.mission}
            </label>
            {loadingJobs ? (
              <div className="flex items-center gap-2 p-3 bg-neutral-50 rounded-xl text-sm text-neutral-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.loadingMissions}
              </div>
            ) : userJobs.length === 0 ? (
              <div className="p-4 bg-warning-50 rounded-tile text-sm text-warning-700">
                <p className="font-medium">{t.noEligibleMissions}</p>
                <p className="text-xs mt-1">{t.noEligibleMissionsDesc}</p>
              </div>
            ) : (
              <select
                id={`${uid}-mission`}
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="field focus:ring-2 focus:ring-brand-500 focus:border-brand-600 outline-none bg-white"
                required
              >
                <option value="">{t.selectMission}</option>
                {userJobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    #{job.id} ·{" "}
                    {getJobTypeLabels(t)[job.job_type] || job.job_type} ·{" "}
                    {ville(job.pickup_governorate) ||
                      job.pickup_address?.split(",")[0]}{" "}
                    →{" "}
                    {ville(job.dropoff_governorate) ||
                      job.dropoff_address?.split(",")[0]}
                  </option>
                ))}
              </select>
            )}

            {/* Selected job preview */}
            {selectedJob && (
              <div className="mt-2 p-3 bg-brand-600/5 border border-brand-600/10 rounded-xl">
                <div className="flex items-center gap-2 text-xs text-neutral-600">
                  <MapPin className="w-3.5 h-3.5 text-brand-600" />
                  <span className="font-medium">
                    {ville(selectedJob.pickup_address)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-neutral-600 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-green-600" />
                  <span className="font-medium">
                    {ville(selectedJob.dropoff_address)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* ✅ P0-02: Reason codes aligned with backend */}
          <div>
            <label
              htmlFor={`${uid}-motif`}
              className="block text-sm font-medium text-neutral-700 mb-1.5"
            >
              {t.reason}
            </label>
            <select
              id={`${uid}-motif`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="field focus:ring-2 focus:ring-brand-500 focus:border-brand-600 outline-none bg-white"
              required
            >
              <option value="">{t.selectReason}</option>
              {Object.entries(getReasonLabels(t)).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {/* ✅ P2-03: Character counter */}
          <div>
            <label
              htmlFor={`${uid}-description`}
              className="block text-sm font-medium text-neutral-700 mb-1.5"
            >
              {t.detailedDesc}
            </label>
            <textarea
              id={`${uid}-description`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder={t.descPlaceholder}
              className={`w-full p-3 border rounded-xl text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-600 outline-none resize-none ${
                descriptionLength > 0 && !isDescriptionValid
                  ? "border-error-300 bg-error-50/30"
                  : "border-neutral-300"
              }`}
              required
            />
            <div className="flex justify-between mt-1">
              <span
                className={`text-xs ${
                  descriptionLength > 0 && !isDescriptionValid
                    ? "text-error-500"
                    : "text-neutral-400"
                }`}
              >
                {descriptionLength > 0 && !isDescriptionValid
                  ? `${20 - descriptionLength} ${t.remainingChars}`
                  : t.minChars}
              </span>
              <span className="text-xs text-neutral-400">
                {descriptionLength}/2000
              </span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 border border-neutral-300 rounded-xl text-[14px] font-bold text-ink-700 hover:bg-neutral-50 transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={
                submitting || !selectedJobId || !reason || !isDescriptionValid
              }
              className="flex-1 py-3 px-4 bg-brand-600 text-white rounded-xl text-sm font-semibold hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              {submitting ? t.creating : t.createDispute}
            </button>
          </div>
        </form>
      </>
    </Modal>
  );
}
