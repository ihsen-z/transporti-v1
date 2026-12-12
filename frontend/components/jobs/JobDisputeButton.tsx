"use client";

import type { JobDetail } from "@/lib/types/jobs";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { AlertTriangle } from "lucide-react";
import Link from "next/link";

interface JobDisputeButtonProps {
  showDisputeButton: boolean;
  job: JobDetail;
  t: AppTranslationKeys;
}

/** Ouverture d'un litige sur la mission. */
export default function JobDisputeButton({
  showDisputeButton,
  job,
  t,
}: JobDisputeButtonProps) {
  return (
    <>
      {showDisputeButton && (
        <Link
          href={`/litiges?job=${job.id}`}
          className="flex items-center justify-center gap-2 w-full py-3 border border-error-200 bg-error-50 text-error-700 rounded-xl text-sm font-semibold hover:bg-error-100 transition-colors"
        >
          <AlertTriangle className="w-4 h-4" />
          {t.jobDetail.reportProblem}
        </Link>
      )}
    </>
  );
}
