"use client";

import type { Dispatch } from "react";
import type { SetStateAction } from "react";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import { XCircle } from "lucide-react";

interface JobCancelButtonProps {
  showCancelButton: boolean;
  setActiveDialog: Dispatch<
    SetStateAction<
      | "confirmDelivery"
      | "cancelJob"
      | "markDelivered"
      | "transporterCancel"
      | null
    >
  >;
  cancelling: boolean;
  t: AppTranslationKeys;
}

/** Annulation par le client propriétaire. */
export default function JobCancelButton({
  showCancelButton,
  setActiveDialog,
  cancelling,
  t,
}: JobCancelButtonProps) {
  return (
    <>
      {showCancelButton && (
        <button
          onClick={() => setActiveDialog("cancelJob")}
          disabled={cancelling}
          className="flex items-center justify-center gap-2 w-full py-3 border border-neutral-300 bg-white text-neutral-700 rounded-xl text-sm font-semibold hover:bg-neutral-50 hover:border-neutral-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {cancelling ? (
            t.jobDetail.cancelling
          ) : (
            <>
              <XCircle className="w-4 h-4" />
              {t.jobDetail.cancelThisMission}
            </>
          )}
        </button>
      )}
    </>
  );
}
