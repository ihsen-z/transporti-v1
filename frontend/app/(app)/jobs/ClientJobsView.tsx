"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Package, Plus } from "lucide-react";
import JobCard from "@/components/dashboard/JobCard";
import { useJobs } from "@/hooks/useJobs";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import LoadingState from "@/components/ui/LoadingState";
import Pagination, { paginateArray } from "@/components/ui/Pagination";
import {
  getMySentRequests,
  ongletDeLaDemande,
  type OngletExpedition,
  type TripRequest,
} from "@/lib/services/tripRequests";
import { urlJob } from "@/lib/routes/jobs";
import { useCanalClassiqueOuvert } from "@/hooks/usePlatformConfig";
import { useVilles } from "@/lib/i18n/textesServeur";
import { interpolate } from "@/lib/i18n/interpolate";

/* -------------------------------------------------------------------------- */
/*  ClientJobsView — Original client view (unchanged from before)             */
/* -------------------------------------------------------------------------- */

export function ClientJobsView() {
  const { t } = useAppI18n();
  const { trajet: nomTrajet } = useVilles();
  const canalClassique = useCanalClassiqueOuvert();
  const { data: jobs, loading } = useJobs();
  const [clientPage, setClientPage] = useState(1);
  const CLIENT_PAGE_SIZE = 10;

  // C2.1 — les demandes envoyees sur des trajets retour. `trip-requests/my/`
  // existait cote backend mais n etait consomme nulle part : un client ayant
  // envoye une demande n en avait AUCUNE liste et devait se souvenir du trajet
  // pour la retrouver. Sans elles, cet ecran ne montrerait que les demandes
  // classiques — donc tout sauf le parcours que le pivot met en avant.
  const [demandesEnvoyees, setDemandesEnvoyees] = useState<TripRequest[]>([]);
  const [ongletExpedition, setOngletExpedition] =
    useState<OngletExpedition>("attente");

  useEffect(() => {
    let annule = false;
    void getMySentRequests()
      .then((liste) => {
        if (!annule) setDemandesEnvoyees(liste);
      })
      // L echec ne doit pas vider l ecran : les demandes classiques restent
      // affichees, seules les demandes sur trajets retour manquent.
      .catch(() => {});
    return () => {
      annule = true;
    };
  }, []);

  // Le tri primaire est « qui doit agir maintenant », pas la date. Un job
  // classique attend une offre tant qu il est PUBLISHED ; ensuite il suit son
  // execution.
  const ongletDuJob = (statut: string): OngletExpedition => {
    if (statut === "PUBLISHED" || statut === "DRAFT") return "attente";
    if (statut === "MATCHED") return "a-payer";
    if (statut === "IN_PROGRESS") return "en-cours";
    return "terminees";
  };

  const jobsDeLOnglet = jobs.filter(
    (j) => ongletDuJob(j.status) === ongletExpedition,
  );
  const demandesDeLOnglet = demandesEnvoyees.filter(
    (d) => ongletDeLaDemande(d) === ongletExpedition,
  );

  const compteur = (cle: OngletExpedition) =>
    jobs.filter((j) => ongletDuJob(j.status) === cle).length +
    demandesEnvoyees.filter((d) => ongletDeLaDemande(d) === cle).length;

  const ONGLETS_EXPEDITION: { cle: OngletExpedition; label: string }[] = [
    { cle: "attente", label: t.ecrans.expeditions.attente },
    { cle: "negociation", label: t.ecrans.expeditions.negociation },
    { cle: "a-payer", label: t.ecrans.expeditions.aPayer },
    { cle: "en-cours", label: t.ecrans.expeditions.enCours },
    { cle: "terminees", label: t.ecrans.expeditions.terminees },
  ];

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <LoadingState variant="page" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <p className="text-[14.5px] leading-[1.55] text-ink-500">
            {t.jobsList.clientSubtitle}
          </p>
        </div>
        {/* Canal classique fermé : un nouvel envoi commence par la
            recherche d'un trajet retour. */}
        <Link
          href={canalClassique ? "/demandes/nouvelle" : "/recherche"}
          className="bg-brand-700 hover:bg-brand-800 text-white font-semibold px-6 py-3 rounded-lg shadow-sm transition-colors flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          {canalClassique ? t.jobsList.newTransport : t.jobsList.findTrip}
        </Link>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-surface rounded-tile shadow-card p-4 text-center">
          <p className="text-[21px] font-extrabold tracking-heading text-ink-900">
            {jobs.length}
          </p>
          <p className="text-sm text-neutral-600">
            {t.jobsList.clientStatTotal}
          </p>
        </div>
        <div className="bg-surface rounded-tile shadow-card p-4 text-center">
          <p className="text-2xl font-bold text-orange-600">
            {jobs.filter((j) => j.status === "PUBLISHED").length}
          </p>
          <p className="text-sm text-neutral-600">
            {t.jobsList.clientStatPublished}
          </p>
        </div>
        <div className="bg-surface rounded-tile shadow-card p-4 text-center">
          <p className="text-2xl font-bold text-accent-600">
            {jobs.filter((j) => j.status === "IN_PROGRESS").length}
          </p>
          <p className="text-sm text-neutral-600">
            {t.jobsList.clientStatInProgress}
          </p>
        </div>
        <div className="bg-surface rounded-tile shadow-card p-4 text-center">
          <p className="text-2xl font-bold text-green-600">
            {jobs.filter((j) => j.status === "COMPLETED").length}
          </p>
          <p className="text-sm text-neutral-600">
            {t.jobsList.clientStatCompleted}
          </p>
        </div>
      </div>

      {/* C2.1 — onglets ordonnes par qui doit agir. « En negociation » porte
          les contre-propositions qui attendent la decision du client : c est
          ce qu il doit voir en premier. */}
      <div
        role="tablist"
        aria-label={t.ecrans.expeditions.filtrer}
        className="flex flex-wrap gap-2 mb-6"
      >
        {ONGLETS_EXPEDITION.map(({ cle, label }) => {
          const actif = ongletExpedition === cle;
          const n = compteur(cle);
          return (
            <button
              key={cle}
              type="button"
              role="tab"
              aria-selected={actif}
              data-testid={`expeditions-onglet-${cle}`}
              onClick={() => setOngletExpedition(cle)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border focus-visible:ring-2 focus-visible:ring-blue-700/30 outline-none ${
                actif
                  ? "bg-brand-600 text-white border-brand-600"
                  : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
              }`}
            >
              {label}
              {n > 0 && <span className="ms-2 tabular-nums">· {n}</span>}
            </button>
          );
        })}
      </div>

      {/* Demandes envoyees sur des trajets retour, dans l onglet courant. */}
      {demandesDeLOnglet.length > 0 && (
        <div className="flex flex-col gap-3 mb-4">
          {demandesDeLOnglet.map((demande) => (
            <Link
              key={`req-${demande.id}`}
              href={urlJob(demande.job, true)}
              data-testid="expeditions-ligne"
              className="block bg-surface rounded-card shadow-card p-4 hover:border-brand-600/40 focus-visible:ring-2 focus-visible:ring-blue-700/30 outline-none"
            >
              <p className="font-semibold text-neutral-900">
                {nomTrajet(demande.job_pickup, demande.job_dropoff)}
              </p>
              <p className="text-sm text-neutral-500 mt-1">
                {demande.status === "COUNTERED" && demande.counter_price
                  ? interpolate(t.ecrans.expeditions.contreRecue, {
                      prix: demande.counter_price,
                    })
                  : interpolate(t.ecrans.expeditions.votreProposition, {
                      prix: demande.proposed_price,
                    })}
              </p>
            </Link>
          ))}
        </div>
      )}

      {/* Jobs List */}
      {jobsDeLOnglet.length === 0 && demandesDeLOnglet.length === 0 ? (
        <div className="bg-surface rounded-card shadow-card p-12 text-center">
          <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Package className="w-8 h-8 text-neutral-400" />
          </div>
          <h3 className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-2">
            {t.jobsList.clientEmptyTitle}
          </h3>
          <p className="text-neutral-600 mb-4">
            {canalClassique
              ? t.jobsList.clientEmptyDesc
              : t.jobsList.clientEmptyDescReturn}
          </p>
          <Link
            href={canalClassique ? "/demandes/nouvelle" : "/recherche"}
            className="bg-brand-700 hover:bg-brand-800 text-white font-medium px-6 py-2 rounded-lg transition-colors inline-block"
          >
            {canalClassique ? t.jobsList.clientEmptyCta : t.jobsList.findTrip}
          </Link>
        </div>
      ) : (
        <div className="stagger flex flex-col gap-4">
          {paginateArray(jobsDeLOnglet, clientPage, CLIENT_PAGE_SIZE).map(
            (job) => (
              <div key={job.id} data-testid="expeditions-ligne">
                <JobCard job={job} />
              </div>
            ),
          )}
        </div>
      )}

      {/* Pagination */}
      <Pagination
        currentPage={clientPage}
        totalItems={jobsDeLOnglet.length}
        pageSize={CLIENT_PAGE_SIZE}
        onPageChange={setClientPage}
      />
    </div>
  );
}
