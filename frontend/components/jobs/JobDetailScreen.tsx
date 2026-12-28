"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

import {
  type NatureDeJob,
  SEGMENT_PAR_NATURE,
  natureDepuisRetour,
  urlJob,
} from "@/lib/routes/jobs";
import { useJobDetail } from "@/hooks/useJobDetail";
import { usePaiementMission } from "@/components/jobs/usePaiementMission";
import { useReservationTrajet } from "@/components/jobs/useReservationTrajet";
import { useLivraisonMission } from "@/components/jobs/useLivraisonMission";
import { TripRequestDialog } from "@/components/jobs/TripRequestDialog";
import { JobDetailDialogs } from "@/components/jobs/JobDetailDialogs";
import { ReturnTripClientPanel } from "@/components/jobs/ReturnTripClientPanel";
import { MissionInProgressPanel } from "@/components/jobs/MissionInProgressPanel";
import { PositionPanel } from "@/components/jobs/position/PositionPanel";
import { MissionMatchedPanel } from "@/components/jobs/MissionMatchedPanel";

import { JobPreview } from "@/components/jobs/JobPreview";
import { OfferForm } from "@/components/offers/OfferForm";

import { TripRequestsPanel } from "@/components/return-trips/TripRequestsPanel";
import { OfferList } from "@/components/offers/OfferList";
import { MissionStepper } from "@/components/jobs/MissionStepper";
import { PostDeliveryPanel } from "@/components/jobs/PostDeliveryPanel";
import ReturnPromptBanner from "@/components/return-trips/ReturnPromptBanner";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

import { interpolate } from "@/lib/i18n/interpolate";
import { usePlatformConfig } from "@/hooks/usePlatformConfig";
import { moyenDePaiementParDefaut } from "@/lib/services/platformConfig";
import { BadgeCheck, ShieldAlert, Eye } from "lucide-react";
import Link from "next/link";
import AcceptedTransporterCard from "./AcceptedTransporterCard";
import { MyOfferCard } from "@/components/offers/MyOfferCard";
import JobClientInfoCard from "./JobClientInfoCard";
import RouteEstimationCard from "./RouteEstimationCard";
import TrustSecurityBanner from "./TrustSecurityBanner";
import JobCancelButton from "./JobCancelButton";
import JobDisputeButton from "./JobDisputeButton";

/**
 * Ecran de detail d'un job, partage par /demandes/<id> et /trajets/<id>.
 *
 * Le decoupage se fait par NATURE (demande classique / trajet retour), pas par
 * role : voir lib/routes/jobs.ts. Cet ecran garde donc ses deux compositions
 * par URL — proprietaire et visiteur — inchangees.
 */
export function JobDetailScreen({ nature }: { nature: NatureDeJob }) {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const jobId = params?.id
    ? parseInt(Array.isArray(params.id) ? params.id[0] : params.id)
    : null;
  const { showToast } = useToast();
  const { t } = useAppI18n();
  const paymentConfig = usePlatformConfig();

  // Lecture deleguee a useJobDetail : etat, effet de chargement et distinction
  // des erreurs vivaient jusqu'ici au milieu des douze gestionnaires d'action.
  // Les noms sont conserves pour que ce commit ne fasse QUE deplacer.
  const {
    transport: job,
    chargement: loading,
    erreur: fetchError,
    relire: fetchJob,
  } = useJobDetail(jobId);

  // Chemin canonique de cette page. Sert aux nettoyages d'URL (retour de la
  // passerelle de paiement) : y remettre /jobs/<id> renverrait le lecteur dans
  // la route de resolution, avec son ecran d'attente, pour rien.
  const cheminCanonique = `${SEGMENT_PAR_NATURE[nature]}/${jobId}`;

  // Garde-fou de coherence. On peut atteindre /trajets/<id> avec l'id d'une
  // demande classique — lien fabrique a la main, id recycle, appelant qui s'est
  // trompe de nature. L'URL mentirait alors sur ce qu'elle montre. On remplace
  // par l'URL juste plutot que de laisser l'incoherence passer en silence.
  useEffect(() => {
    if (!job) return;
    // `=== true` comme partout ailleurs dans cet ecran : le champ peut etre
    // absent de la charge utile, et `undefined` n'est pas « trajet retour ».
    const estRetour = job.is_return_trip === true;
    if (natureDepuisRetour(estRetour) !== nature) {
      router.replace(urlJob(job.id, estRetour));
    }
  }, [job, nature, router]);

  const { paying, confirmingStart, handlePayNow, handleConfirmStart } =
    usePaiementMission({ jobId, fetchJob, cheminCanonique });
  const {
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
  } = useReservationTrajet({ job, fetchJob, paymentConfig });
  const {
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
    setPodFile,
    milestoneLoading,
    handleMarkDelivered,
    handleLogMilestone,
    handleTransporterCancel,
  } = useLivraisonMission({ job, fetchJob });

  if (loading)
    return (
      <div className="p-8 text-center text-neutral-500">
        {t.jobDetail.loading}
      </div>
    );
  if (!job) {
    if (fetchError === "network")
      return (
        <div role="alert" className="p-8 text-center">
          <p className="text-neutral-900 font-medium">
            {t.jobDetail.loadFailTitle}
          </p>
          <p className="text-neutral-500 text-sm mt-1">
            {t.jobDetail.loadFailDesc}
          </p>
          <button
            onClick={fetchJob}
            className="mt-4 btn-base min-h-[44px] rounded-cta bg-blue-700 px-4 text-[14.5px] text-white shadow-blue transition-colors duration-120 hover:bg-blue-800 active:translate-y-px"
          >
            {t.jobDetail.retry}
          </button>
        </div>
      );
    return (
      <div className="p-8 text-center text-error-500">
        {t.jobDetail.notFound}
      </div>
    );
  }

  const isOwner = user?.id === job.owner?.id;
  const isClient = user?.role?.toUpperCase() === "CLIENT";
  const isTransporter = user?.role?.toUpperCase() === "TRANSPORTER";
  const isVerified = user?.is_verified === true;
  const isReturnTrip = job.is_return_trip === true;
  const isClientViewingReturnTrip =
    isClient && !isOwner && isReturnTrip && job.status === "PUBLISHED";
  // C2': when the transporter already has an offer (any status — the backend
  // forbids re-submission), show the "your offer" card instead of the form.
  const myOffer = job.my_offer ?? null;
  const showMyOfferCard =
    isTransporter && !isOwner && job.status === "PUBLISHED" && !!myOffer;
  // Canal classique fermé : déposer une offre sur une demande classique est
  // une ENTRÉE du canal (le serveur la refuse en 403). La consultation de la
  // mission, elle, reste entière.
  const offreOuverte = isReturnTrip || paymentConfig.classic_channel_enabled;
  const showOfferForm =
    isTransporter &&
    !isOwner &&
    job.status === "PUBLISHED" &&
    isVerified &&
    !myOffer &&
    offreOuverte;
  const showVerificationGate =
    isTransporter &&
    !isOwner &&
    job.status === "PUBLISHED" &&
    !isVerified &&
    offreOuverte;
  const showOffersList =
    isOwner && (job.status === "PUBLISHED" || job.status === "IN_PROGRESS");
  const showCancelButton =
    isOwner &&
    isClient &&
    (job.status === "PUBLISHED" || job.status === "MATCHED");
  const isAssignedTransporter =
    isTransporter && job.accepted_transporter?.id === user?.id;
  // Sur un trajet retour, l'annonce appartient au transporteur : le client
  // engagé se reconnaît à sa demande acceptée, pas à la propriété.
  const isEngagedClient =
    isClient && (isOwner || job.my_trip_request?.status === "ACCEPTED");
  const showDisputeButton =
    (job.status === "IN_PROGRESS" || job.status === "COMPLETED") &&
    (isEngagedClient || isAssignedTransporter) &&
    (!job.completed_at ||
      Date.now() - new Date(job.completed_at as string).getTime() <
        15 * 86400000);

  // Post-livraison logic — le détail des sous-états (confirmation, avis) est
  // désormais géré par <PostDeliveryPanel/> (D1' : un panneau cohérent).
  const isCompleted = job.status === "COMPLETED";
  const clientConfirmed = job.client_confirmed === true;
  const hasReviewed = job.has_reviewed === true;
  const showMarkDelivered =
    job.status === "IN_PROGRESS" && isAssignedTransporter;

  return (
    <div className="min-h-screen bg-neutral-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-8">
        {/* Status Banner */}
        <div className="flex items-center justify-between">
          <h1 className="text-[21px] font-extrabold tracking-heading text-ink-900">
            {interpolate(t.jobDetail.title, { id: job.id })}
          </h1>
          <StatusBadge status={job.status} />
        </div>

        {/* P1-02: Mission progress stepper */}
        <MissionStepper
          status={job.status}
          completedAt={job.completed_at ?? undefined}
        />

        {/* P1-05: View counter (visible to job owner) */}
        {isOwner && (job.view_count ?? 0) > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-neutral-500 justify-end">
            <Eye className="w-3.5 h-3.5" />
            {interpolate(t.jobDetail.viewCount, {
              count: job.view_count ?? 0,
              s: (job.view_count ?? 0) > 1 ? "s" : "",
            })}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-8">
          {/* Main Content: Job Preview */}
          <div className="min-w-0 max-w-full">
            <JobPreview data={job} isOwner={isOwner} />

            {/* Accepted Transporter Info (visible when job is assigned) */}
            <AcceptedTransporterCard
              job={job}
              isCompleted={isCompleted}
              t={t}
            />
          </div>

          {/* Sidebar: Actions */}
          <div className="space-y-6 min-w-0 flex-shrink-0">
            {/* Verification Gate */}
            {showVerificationGate && (
              <div className="bg-warning-50 rounded-tile p-5">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldAlert className="w-5 h-5 text-warning-600" />
                  <h3 className="font-semibold text-warning-800">
                    {t.jobDetail.verifRequired}
                  </h3>
                </div>
                <p className="text-sm text-warning-700 mb-3">
                  {t.jobDetail.verifRequiredDesc}
                </p>
                <Link
                  href="/documents"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 transition-colors"
                >
                  <ShieldAlert className="w-4 h-4" />
                  {t.jobDetail.completeVerif}
                </Link>
              </div>
            )}

            {/* WS-F F1 — owner's return trip management panel */}
            {isOwner && isReturnTrip && (
              <TripRequestsPanel job={job} onChanged={fetchJob} />
            )}

            {/* Transporter Actions */}
            {showMyOfferCard && myOffer && (
              <MyOfferCard offer={myOffer} onChanged={fetchJob} />
            )}
            {showOfferForm && (
              <OfferForm
                jobId={job.id}
                jobType={job.job_type}
                commissionRate={
                  typeof job.commission_rate === "number"
                    ? job.commission_rate
                    : null
                }
                priceTndMin={
                  job.price_tnd_min != null
                    ? Number(job.price_tnd_min)
                    : undefined
                }
                priceTndMax={
                  job.price_tnd_max != null
                    ? Number(job.price_tnd_max)
                    : undefined
                }
                onOfferSubmitted={() => {
                  showToast("success", t.jobDetail.offerSent);
                  fetchJob();
                }}
              />
            )}

            {/* Client Info Card (for transporters) */}
            <JobClientInfoCard isTransporter={isTransporter} job={job} t={t} />

            {/* Route Estimation */}
            <RouteEstimationCard job={job} t={t} />

            {/* Client Actions: Offers List */}
            {showOffersList && (
              <div className="bg-surface rounded-card shadow-card p-4 border">
                <h3 className="font-bold text-neutral-900 mb-4 flex items-center gap-2">
                  <BadgeCheck className="w-5 h-5 text-blue-700" />
                  {t.jobDetail.offersReceived}
                </h3>
                <OfferList
                  jobId={job.id}
                  isJobOwner={isOwner}
                  onOfferAccepted={fetchJob}
                />
              </div>
            )}

            {/* Return Trip CTA for Clients */}
            {isClientViewingReturnTrip && (
              <ReturnTripClientPanel
                job={job}
                actionEnCours={counterActionLoading}
                onOuvrirLaDemande={() => {
                  setBookingPrice(String(job.price_tnd_min || ""));
                  setBookingPayment(moyenDePaiementParDefaut(paymentConfig));
                  setShowBookingModal(true);
                }}
                onAccepterContreProposition={handleAcceptCounter}
                onRetirerLaDemande={handleCancelTripRequest}
              />
            )}

            {/* Booking Confirmation Modal */}
            <TripRequestDialog
              ouvert={showBookingModal}
              job={job}
              description={bookingDescription}
              prix={bookingPrice}
              paiement={bookingPayment}
              enCours={bookingLoading}
              onDescriptionChange={setBookingDescription}
              onPrixChange={setBookingPrice}
              onPaiementChange={setBookingPayment}
              onFermer={() => setShowBookingModal(false)}
              onValider={
                job.instant_booking
                  ? handleBookReturnTrip
                  : handleSendTripRequest
              }
            />

            {/* Trust & Security Banner */}
            <TrustSecurityBanner t={t} paymentConfig={paymentConfig} />

            {/* D3 — MATCHED: assigned, payment being secured */}
            {job.status === "MATCHED" &&
              (isEngagedClient || isAssignedTransporter) && (
                <MissionMatchedPanel
                  job={job}
                  estLeClient={isEngagedClient}
                  estLeTransporteurAssigne={isAssignedTransporter}
                  paiementEnCours={paying}
                  demarrageEnCours={confirmingStart}
                  onPayer={handlePayNow}
                  onConfirmerLeDemarrage={handleConfirmStart}
                />
              )}

            {/* In Progress Status */}
            {job.status === "IN_PROGRESS" && (
              <MissionInProgressPanel
                job={job}
                estLeTransporteurAssigne={isAssignedTransporter}
                peutMarquerLivre={showMarkDelivered}
                jalonEnCours={milestoneLoading}
                livraisonEnCours={completing}
                onEnregistrerJalon={handleLogMilestone}
                onDemanderLaLivraison={() => setActiveDialog("markDelivered")}
                onDemanderLAnnulation={() =>
                  setActiveDialog("transporterCancel")
                }
              />
            )}

            {/* Où en est le transporteur : pendant le trajet, pour les deux
                parties engagées. Le serveur ne sert `position` qu'à elles. */}
            {job.status === "IN_PROGRESS" &&
              job.position &&
              (isAssignedTransporter || isEngagedClient) && (
                <PositionPanel
                  jobId={job.id}
                  position={job.position}
                  depart={job.pickup_governorate ?? ""}
                  arrivee={job.dropoff_governorate ?? ""}
                  role={isAssignedTransporter ? "transporteur" : "client"}
                />
              )}

            {/* ============================================ */}
            {/* POST-LIVRAISON FLOW (BL-03, UX-01, D1')     */}
            {/* Panneau unique cohérent — cf PostDeliveryPanel */}
            {/* ============================================ */}

            {/* T4.4 — l'amorce de retour à vide. Réservée au transporteur qui
                a exécuté la mission : le client n'a rien à publier, et le
                propriétaire d'un trajet retour n'est pas dans ce cas de figure.
                Placée AVANT le panneau post-livraison, parce que c'est l'action
                la plus rentable de l'écran à cet instant. */}
            {isCompleted && isAssignedTransporter && (
              <ReturnPromptBanner
                missionId={job.id}
                depuis={job.dropoff_governorate ?? ""}
                vers={job.pickup_governorate ?? ""}
              />
            )}

            {isCompleted && (
              <PostDeliveryPanel
                jobId={job.id}
                isOwner={isOwner}
                isTransporter={isTransporter}
                clientConfirmed={clientConfirmed}
                hasReviewed={hasReviewed}
                confirming={confirming}
                onConfirmClick={() => setActiveDialog("confirmDelivery")}
                onReviewSubmitted={fetchJob}
              />
            )}

            {/* Cancel Button — visible on PUBLISHED/MATCHED for client owner */}
            <JobCancelButton
              showCancelButton={showCancelButton}
              setActiveDialog={setActiveDialog}
              cancelling={cancelling}
              t={t}
            />

            {/* Dispute Button — visible on IN_PROGRESS or COMPLETED */}
            <JobDisputeButton
              showDisputeButton={showDisputeButton}
              job={job}
              t={t}
            />
          </div>
        </div>
      </div>

      {/* ============================================ */}
      {/* DIALOGUES — remplacent window.confirm/prompt */}
      {/* ============================================ */}
      <JobDetailDialogs
        dialogueOuvert={activeDialog}
        job={job}
        codeLivraison={deliveryPin}
        motifAnnulation={cancelReason}
        confirmationEnCours={confirming}
        annulationEnCours={cancelling}
        livraisonEnCours={completing}
        annulationTransporteurEnCours={transporterCancelling}
        onCodeChange={setDeliveryPin}
        onPhotoChange={setPodFile}
        onMotifChange={setCancelReason}
        onFermer={() => setActiveDialog(null)}
        onConfirmerReception={handleConfirmDelivery}
        onAnnulerLeTransport={handleCancelJob}
        onMarquerLivre={handleMarkDelivered}
        onAnnulerCoteTransporteur={handleTransporterCancel}
      />
    </div>
  );
}
