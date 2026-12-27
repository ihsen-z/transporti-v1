import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { urlReservationJob } from "@/lib/routes/jobs";
import {
  accepterContreProposition,
  annulerDemandeSurTrajet,
  envoyerDemandeSurTrajet,
  reserverTrajetRetour,
} from "@/lib/services/jobDetail";
import type { usePlatformConfig } from "@/hooks/usePlatformConfig";
import { moyenDePaiementParDefaut } from "@/lib/services/platformConfig";
import { useToast } from "@/components/ui/Toast";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import type { useJobDetail } from "@/hooks/useJobDetail";

type Lecture = ReturnType<typeof useJobDetail>;

interface Options {
  job: Lecture["transport"];
  fetchJob: Lecture["relire"];
  paymentConfig: ReturnType<typeof usePlatformConfig>;
}

/** Réservation d'une place sur un trajet retour : demande, contre-proposition, annulation. */
export function useReservationTrajet({
  job,
  fetchJob,
  paymentConfig,
}: Options) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t } = useAppI18n();

  // Return trip booking state
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingPrice, setBookingPrice] = useState("");
  // Moyen proposé à l'ouverture de la demande : espèces en mode « espèces
  // seules » (lib/platform/config.ts).
  const [bookingPayment, setBookingPayment] = useState<"DIGITAL" | "COD">(
    moyenDePaiementParDefaut(paymentConfig),
  );
  const [bookingLoading, setBookingLoading] = useState(false);
  // D5 — structured request (default path when instant_booking is off)
  const [bookingDescription, setBookingDescription] = useState("");

  const handleBookReturnTrip = async () => {
    if (!bookingPrice || parseFloat(bookingPrice) <= 0) {
      showToast("error", t.jobDetail.invalidPrice);
      return;
    }
    setBookingLoading(true);
    try {
      await reserverTrajetRetour(job!.id, bookingPrice, bookingPayment);
      showToast("success", t.jobDetail.returnBooked);
      setShowBookingModal(false);
      fetchJob();
    } catch (error) {
      if (error instanceof ApiError && error.body) {
        showToast("error", error.body?.error || t.jobDetail.bookingError);
      } else {
        showToast("error", t.jobDetail.genericError);
      }
    } finally {
      setBookingLoading(false);
    }
  };

  // D5 — send a structured request on a return trip (default path)
  const handleSendTripRequest = async () => {
    if (!bookingPrice || parseFloat(bookingPrice) <= 0) {
      showToast("error", t.jobDetail.invalidPrice);
      return;
    }
    if (!bookingDescription.trim()) {
      showToast("error", t.jobDetail.requestDescriptionRequired);
      return;
    }
    setBookingLoading(true);
    try {
      await envoyerDemandeSurTrajet(
        job!.id,
        bookingDescription.trim(),
        bookingPrice,
        bookingPayment,
      );
      showToast("success", t.jobDetail.requestSent);
      setShowBookingModal(false);
      setBookingDescription("");
      fetchJob();
    } catch (error) {
      if (error instanceof ApiError && error.body) {
        showToast(
          "error",
          String(error.body?.error || t.jobDetail.genericError),
        );
      } else {
        showToast("error", t.jobDetail.genericError);
      }
    } finally {
      setBookingLoading(false);
    }
  };

  // D5 — client accepts the transporter's counter-proposal
  const [counterActionLoading, setCounterActionLoading] = useState(false);
  const handleAcceptCounter = async () => {
    const reqId = job?.my_trip_request?.id;
    if (!reqId) return;
    setCounterActionLoading(true);
    try {
      const resultat = await accepterContreProposition(reqId);
      // En espèces il n'y a rien à payer maintenant : l'écran de paiement était
      // une impasse. On reste ici, où s'affichent le prix, le téléphone, le
      // code de livraison et la suite.
      if (job!.my_trip_request!.payment_method === "COD") {
        showToast("success", t.jobDetail.counterAcceptedCod);
        await fetchJob();
        return;
      }
      showToast("success", t.jobDetail.counterAccepted);
      // C2.1 — accepter une contre-proposition CREE la reservation : le
      // paiement est l'etape suivante et immediate. Sans cette redirection, le
      // client restait sur le detail du trajet et devait trouver seul ou payer,
      // ce qui rompt le critere de convergence du parcours : a chaque etape, le
      // destinataire doit savoir ce qu'il a a faire.
      //
      // Destination : /jobs/<id>/book, l'ecran de CHOIX du moyen de paiement.
      // /reservation/<id> est le suivi d'une reservation deja payee : y
      // envoyer le client avant qu'il ait paye l'aurait laisse devant un etat
      // vide.
      //
      // L'ecran de paiement exige l'identifiant de l'offre en parametre : sans
      // lui il affiche « introuvable ». L'acceptation vient justement de creer
      // cette offre, et la reponse la porte.
      const offreId = resultat?.job?.accepted_transporter?.offer_id;
      router.push(
        offreId
          ? `${urlReservationJob(job!.id)}?offer=${offreId}`
          : urlReservationJob(job!.id),
      );
    } catch (error) {
      if (error instanceof ApiError && error.body) {
        showToast(
          "error",
          String(error.body?.error || t.jobDetail.genericError),
        );
      } else {
        showToast("error", t.jobDetail.genericError);
      }
    } finally {
      setCounterActionLoading(false);
    }
  };

  const handleCancelTripRequest = async () => {
    const reqId = job?.my_trip_request?.id;
    if (!reqId) return;
    setCounterActionLoading(true);
    try {
      await annulerDemandeSurTrajet(reqId);
      showToast("success", t.jobDetail.requestCancelled);
      fetchJob();
    } catch (error) {
      showToast("error", t.jobDetail.genericError);
    } finally {
      setCounterActionLoading(false);
    }
  };
  return {
    showBookingModal,
    setShowBookingModal,
    bookingPrice,
    setBookingPrice,
    bookingPayment,
    setBookingPayment,
    bookingLoading,
    bookingDescription,
    setBookingDescription,
    handleBookReturnTrip,
    handleSendTripRequest,
    counterActionLoading,
    handleAcceptCounter,
    handleCancelTripRequest,
  };
}
