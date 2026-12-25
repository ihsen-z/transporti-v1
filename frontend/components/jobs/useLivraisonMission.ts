import { useRef, useState } from "react";
import {
  ApiError,
  getApiErrorCode,
  getRetryAfterSeconds,
} from "@/lib/api/client";
import {
  minutesDeVerrouillage,
  urlPreuveReutilisable,
  type PreuveTeleversee,
} from "@/lib/jobs/codeLivraison";
import {
  annulerParLeClient,
  annulerParLeTransporteur,
  confirmerLivraisonParLeClient,
  enregistrerJalon,
  marquerLivre,
  televerserPhotoPreuve,
} from "@/lib/services/jobDetail";
import { interpolate } from "@/lib/i18n/interpolate";
import { useToast } from "@/components/ui/Toast";
import { lirePositionSiAutorisee } from "@/lib/position/lirePosition";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import type { useJobDetail } from "@/hooks/useJobDetail";

type Lecture = ReturnType<typeof useJobDetail>;

interface Options {
  job: Lecture["transport"];
  fetchJob: Lecture["relire"];
}

/** Déroulé d'une mission : jalons, livraison avec code, confirmation, annulations. */
export function useLivraisonMission({ job, fetchJob }: Options) {
  const { showToast } = useToast();
  const { t } = useAppI18n();

  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [completing, setCompleting] = useState(false);
  // Dialogues applicatifs — remplacent window.confirm()/prompt() (non stylés,
  // non traduits, motif limité à une ligne).
  const [activeDialog, setActiveDialog] = useState<
    | "confirmDelivery"
    | "cancelJob"
    | "markDelivered"
    | "transporterCancel"
    | null
  >(null);
  const [cancelReason, setCancelReason] = useState("");
  const [transporterCancelling, setTransporterCancelling] = useState(false);

  const handleConfirmDelivery = async () => {
    setActiveDialog(null);
    setConfirming(true);
    try {
      await confirmerLivraisonParLeClient(job!.id);
      showToast("success", t.jobDetail.deliveryConfirmed);
      fetchJob();
    } catch (error) {
      if (error instanceof ApiError && error.body) {
        showToast("error", error.body?.error || t.jobDetail.confirmError);
      } else {
        showToast("error", t.jobDetail.genericError);
      }
    } finally {
      setConfirming(false);
    }
  };

  const handleCancelJob = async () => {
    setActiveDialog(null);
    setCancelling(true);
    try {
      await annulerParLeClient(job!.id);
      showToast("success", t.jobDetail.cancelSuccess);
      fetchJob();
    } catch (error) {
      if (error instanceof ApiError && error.body) {
        showToast("error", error.body?.error || t.jobDetail.cancelError);
      } else {
        showToast("error", t.jobDetail.genericError);
      }
    } finally {
      setCancelling(false);
    }
  };

  // D7 — POD: delivery requires the client's 4-digit code (+ optional photo)
  const [deliveryPin, setDeliveryPin] = useState("");
  const [podFile, setPodFile] = useState<File | null>(null);
  const [milestoneLoading, setMilestoneLoading] = useState(false);
  // Photo déjà téléversée : un essai refusé ne doit pas la renvoyer.
  const preuveTeleversee = useRef<PreuveTeleversee | null>(null);

  const handleMarkDelivered = async () => {
    const hasBooking = !!job?.booking_payment_method;
    if (hasBooking && deliveryPin.trim().length !== 4) {
      showToast("error", t.jobDetail.pinRequired);
      return;
    }
    setActiveDialog(null);
    setCompleting(true);
    try {
      // La photo de preuve est optionnelle : le service rend une chaine vide
      // quand elle echoue, et la livraison s'enregistre quand meme.
      const { url: podPhotoUrl, preuve } = await urlPreuveReutilisable(
        podFile,
        preuveTeleversee.current,
        televerserPhotoPreuve,
      );
      preuveTeleversee.current = preuve;
      await marquerLivre(job!.id, deliveryPin.trim(), podPhotoUrl);
      showToast("success", t.jobDetail.markedDelivered);
      setDeliveryPin("");
      setPodFile(null);
      preuveTeleversee.current = null;
      fetchJob();
    } catch (err) {
      if (getApiErrorCode(err) === "PIN_LOCKED") {
        // 423 : trop d'essais. Sans délai = verrouillé jusqu'au support.
        const secondes = getRetryAfterSeconds(err);
        showToast(
          "error",
          secondes
            ? interpolate(t.jobDetail.pinLockedTimed, {
                minutes: minutesDeVerrouillage(secondes),
              })
            : t.jobDetail.pinLockedSupport,
        );
      } else if (err instanceof ApiError && err.body) {
        showToast("error", String(err.body?.error || t.jobDetail.confirmError));
      } else {
        showToast("error", t.jobDetail.networkRetry);
      }
    } finally {
      setCompleting(false);
    }
  };

  // D2' — mission milestones (arrived at pickup / loaded-en route)
  const handleLogMilestone = async (event: "ARRIVED_PICKUP" | "LOADED") => {
    setMilestoneLoading(true);
    try {
      // Jamais de demande d'accord ici : la position n'est jointe que si le
      // transporteur l'a déjà autorisée en partageant sa position.
      const lecture = await lirePositionSiAutorisee();
      await enregistrerJalon(
        job!.id,
        event,
        lecture.ok ? { lat: lecture.lat, lng: lecture.lng } : undefined,
      );
      showToast("success", t.jobDetail.milestoneSaved);
      fetchJob();
    } catch (err) {
      if (err instanceof ApiError && err.body?.error) {
        showToast("error", String(err.body.error));
      } else {
        showToast("error", t.jobDetail.genericError);
      }
    } finally {
      setMilestoneLoading(false);
    }
  };

  const handleTransporterCancel = async () => {
    if (!cancelReason.trim()) return;
    setTransporterCancelling(true);
    try {
      await annulerParLeTransporteur(job!.id, cancelReason.trim());
      setActiveDialog(null);
      setCancelReason("");
      showToast("success", t.jobDetail.transporterCancelSuccess);
      fetchJob();
    } catch (err) {
      if (err instanceof ApiError && err.body) {
        showToast(
          "error",
          String(err.body?.error || t.jobDetail.unexpectedError),
        );
      } else {
        showToast("error", t.jobDetail.networkError);
      }
    } finally {
      setTransporterCancelling(false);
    }
  };
  return {
    confirming,
    cancelling,
    completing,
    activeDialog,
    setActiveDialog,
    cancelReason,
    setCancelReason,
    transporterCancelling,
    handleConfirmDelivery,
    handleCancelJob,
    deliveryPin,
    setDeliveryPin,
    podFile,
    setPodFile,
    milestoneLoading,
    handleMarkDelivered,
    handleLogMilestone,
    handleTransporterCancel,
  };
}
