import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import {
  confirmerDemarrage,
  initierPaiement,
  verifierPaiement,
} from "@/lib/services/jobDetail";
import { useToast } from "@/components/ui/Toast";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import type { useJobDetail } from "@/hooks/useJobDetail";

type Lecture = ReturnType<typeof useJobDetail>;

interface Options {
  jobId: number | null;
  fetchJob: Lecture["relire"];
  cheminCanonique: string;
}

/** Paiement d'une mission attribuée : retour de la passerelle, payer, confirmer le départ. */
export function usePaiementMission({
  jobId,
  fetchJob,
  cheminCanonique,
}: Options) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const { t } = useAppI18n();

  // Handle payment gateway return (D3): confirm the authoritative status with
  // the backend (/api/payments/verify/) — this is what flips the escrow to
  // HELD and starts the mission, including in SANDBOX mode.
  useEffect(() => {
    const paymentStatus = searchParams?.get("payment");
    const gatewayRef = searchParams?.get("ref");
    if (paymentStatus === "success") {
      (async () => {
        try {
          if (gatewayRef) {
            await verifierPaiement(gatewayRef);
          }
          showToast("success", t.jobDetail.paymentSuccess);
        } catch (_e) {
          showToast("error", t.jobDetail.paymentFailed);
        } finally {
          router.replace(cheminCanonique, { scroll: false });
          fetchJob();
        }
      })();
    } else if (paymentStatus === "failed") {
      showToast("error", t.jobDetail.paymentFailed);
      router.replace(cheminCanonique, { scroll: false });
    }
  }, [searchParams]);

  // D3 — MATCHED actions
  const [paying, setPaying] = useState(false);
  const [confirmingStart, setConfirmingStart] = useState(false);

  const handlePayNow = async () => {
    if (!jobId) return;
    setPaying(true);
    try {
      const res = await initierPaiement(jobId);
      if (res?.payment_url) {
        window.location.href = res.payment_url;
        return;
      }
      showToast("error", t.jobDetail.paymentFailed);
    } catch (error) {
      if (error instanceof ApiError && error.body?.error) {
        showToast("error", String(error.body.error));
      } else {
        showToast("error", t.jobDetail.paymentFailed);
      }
    } finally {
      setPaying(false);
    }
  };

  const handleConfirmStart = async () => {
    if (!jobId) return;
    setConfirmingStart(true);
    try {
      await confirmerDemarrage(jobId);
      showToast("success", t.jobDetail.startConfirmed);
      fetchJob();
    } catch (error) {
      if (error instanceof ApiError && error.body?.error) {
        showToast("error", String(error.body.error));
      } else {
        showToast("error", t.jobDetail.genericError);
      }
    } finally {
      setConfirmingStart(false);
    }
  };
  return {
    paying,
    confirmingStart,
    handlePayNow,
    handleConfirmStart,
  };
}
