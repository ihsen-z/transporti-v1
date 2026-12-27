"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusCircle, RotateCcw } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ReturnTripRow from "@/components/return-trips/ReturnTripRow";
import {
  duplicateReturnTrip,
  extendReturnTrip,
  getMyReturnTrips,
  unpublishReturnTrip,
  type ReturnTrip,
} from "@/lib/services/returnTrips";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { useVilles } from "@/lib/i18n/textesServeur";
import { interpolate } from "@/lib/i18n/interpolate";

/**
 * T1.3 — Mes trajets publiés, l'inventaire du transporteur.
 *
 * Classé **Core** par le pivot : « un inventaire non gérable pollue la
 * recherche client ». C'est aussi la destination de la redirection après
 * publication, qui pointait provisoirement vers /jobs.
 *
 * Cette page compose : toute la logique réseau vit dans
 * `lib/services/returnTrips.ts` (CLAUDE.md §4).
 */
export default function MesRetoursPage() {
  const { t } = useAppI18n();
  const router = useRouter();
  const { showToast } = useToast();
  const { trajet: nomTrajet } = useVilles();

  const [trajets, setTrajets] = useState<ReturnTrip[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [enCours, setEnCours] = useState<number | null>(null);
  const [aDepublier, setADepublier] = useState<ReturnTrip | null>(null);

  const charger = useCallback(async () => {
    setErreur(false);
    try {
      setTrajets(await getMyReturnTrips());
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  /** Exécute une action sur une ligne, puis recharge l'inventaire. */
  const agir = async <T,>(
    trajet: ReturnTrip,
    action: () => Promise<T>,
    succes: string | ((resultat: T) => string),
  ) => {
    setEnCours(trajet.id);
    try {
      const resultat = await action();
      showToast(
        "success",
        typeof succes === "function" ? succes(resultat) : succes,
      );
      await charger();
    } catch {
      showToast("error", t.ecrans.commun.actionEchouee);
    } finally {
      setEnCours(null);
    }
  };

  const onEditer = (trajet: ReturnTrip) =>
    router.push(`/retours/nouveau?edit=${trajet.id}`);

  const onProlonger = (trajet: ReturnTrip) =>
    agir(
      trajet,
      () => extendReturnTrip(trajet),
      // Une demande portait sur l'ancienne date : le serveur l'a fermée.
      (resultat) =>
        resultat.closed_requests
          ? t.ecrans.retours.prolongeDemandesFermees
          : t.ecrans.retours.prolonge,
    );

  const onDupliquer = (trajet: ReturnTrip) =>
    agir(trajet, () => duplicateReturnTrip(trajet), t.ecrans.retours.duplique);

  const confirmerDepublication = async () => {
    if (!aDepublier) return;
    const trajet = aDepublier;
    setADepublier(null);
    await agir(
      trajet,
      () => unpublishReturnTrip(trajet.id),
      t.ecrans.retours.depublie,
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-[21px] font-extrabold tracking-heading text-ink-900 flex items-center gap-2">
            <RotateCcw className="w-6 h-6 text-brand-600" aria-hidden="true" />
            {t.ecrans.retours.titre}
          </h2>
          <p className="text-sm text-neutral-500 mt-1">
            {t.ecrans.retours.sousTitre}
          </p>
        </div>
        <Link
          href="/retours/nouveau"
          className="cta btn-base min-h-[48px] px-5 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          {t.ecrans.retours.publier}
        </Link>
      </header>

      {trajets === null && !erreur && (
        <div className="flex flex-col gap-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-28 rounded-card" />
          ))}
        </div>
      )}

      {erreur && (
        <div className="border border-neutral-200 rounded-xl p-6 text-center">
          <p className="text-neutral-700">
            {t.ecrans.retours.chargementImpossible}
          </p>
          <button
            type="button"
            onClick={() => void charger()}
            className="mt-3 px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-blue-700/30 outline-none"
          >
            {t.common.retry}
          </button>
        </div>
      )}

      {/* État vide : jamais un cul-de-sac (IA-3). La publication est la seule
          action évidente à ce stade, donc la seule proposée. */}
      {trajets?.length === 0 && (
        <div
          data-testid="retours-vide"
          className="border border-neutral-200 rounded-xl p-8 text-center"
        >
          <p className="font-semibold text-neutral-900">
            {t.ecrans.retours.vide}
          </p>
          <p className="text-sm text-neutral-500 mt-1 mb-5">
            {t.ecrans.retours.videDetail}
          </p>
          <Link
            href="/retours/nouveau"
            className="btn-base min-h-[44px] rounded-cta bg-blue-700 px-4 text-[14.5px] text-white shadow-blue transition-colors duration-120 hover:bg-blue-800 active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            {t.ecrans.retours.publierPremier}
          </Link>
        </div>
      )}

      {trajets && trajets.length > 0 && (
        <div
          data-testid="retours-liste"
          className="stagger flex flex-col gap-3"
        >
          {trajets.map((trajet) => (
            <ReturnTripRow
              key={trajet.id}
              trajet={trajet}
              enCours={enCours === trajet.id}
              onEditer={onEditer}
              onProlonger={onProlonger}
              onDupliquer={onDupliquer}
              onDepublier={setADepublier}
            />
          ))}
        </div>
      )}

      {/* Dépublier rejette et notifie les demandes en attente : la conséquence
          est annoncée avant, pas découverte après. */}
      <ConfirmModal
        open={aDepublier !== null}
        title={t.ecrans.retours.depublierTitre}
        message={
          aDepublier
            ? interpolate(t.ecrans.retours.depublierMessage, {
                trajet: nomTrajet(
                  aDepublier.pickup_governorate,
                  aDepublier.dropoff_governorate,
                ),
              })
            : ""
        }
        confirmLabel={t.ecrans.retours.depublier}
        cancelLabel={t.common.cancel}
        confirmColor="red"
        onConfirm={() => void confirmerDepublication()}
        onCancel={() => setADepublier(null)}
      />
    </div>
  );
}
