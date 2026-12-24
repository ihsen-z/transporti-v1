"use client";

import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";
import { useVilles } from "@/lib/i18n/textesServeur";
import type { PositionState } from "@/lib/types/position";
import {
  estAncienne,
  fractionDuTrajet,
  minutesAvantNouvelleDemande,
  texteDistance,
  texteFraicheur,
} from "@/lib/position/textePosition";
import { RouteProgress } from "./RouteProgress";
import { usePositionMission } from "./usePositionMission";

interface Props {
  jobId: number;
  position: PositionState;
  depart: string;
  arrivee: string;
  /** Qui regarde : le transporteur partage, le client demande. */
  role: "client" | "transporteur";
}

/**
 * Où en est le transporteur — carte commune aux deux parties.
 *
 * Le client y voit une région, une distance arrondie et l'âge du relevé, et
 * peut demander une mise à jour. Le transporteur y partage sa position d'un
 * clic. Personne n'y voit un point sur une carte : c'est écrit en bas.
 */
export function PositionPanel({
  jobId,
  position,
  depart,
  arrivee,
  role,
}: Props) {
  const { t } = useAppI18n();
  const { ville } = useVilles();
  const { showToast } = useToast();
  const { etat, occupe, maintenant, demander, partager } = usePositionMission(
    jobId,
    position,
  );
  const p = t.position;
  const estClient = role === "client";
  const derniere = etat.last;
  const fraction = fractionDuTrajet(derniere);
  const attente = minutesAvantNouvelleDemande(etat, maintenant);

  const agir = async () => {
    const erreur = await (estClient ? demander() : partager());
    if (erreur) showToast("error", p.errors[erreur]);
    else showToast("success", estClient ? p.requestSent : p.shared);
  };

  // Côté client, un seul bouton et trois états : demander, demandé, patienter.
  const libelle = !estClient
    ? p.shareCta
    : etat.request_pending
      ? p.requestPendingCta
      : attente > 0
        ? interpolate(p.requestWaitCta, { n: attente })
        : p.requestCta;

  const distance = derniere ? texteDistance(derniere, p) : "";
  const fraicheur = derniere
    ? texteFraicheur(derniere.created_at, maintenant, p)
    : "";

  return (
    <section className="card flex flex-col gap-4" data-testid="position-panel">
      <h3 className="text-[15px] font-extrabold text-neutral-900">
        {estClient ? p.clientTitle : p.transporterTitle}
      </h3>

      {!estClient && etat.request_pending && (
        <p className="info-banner" data-testid="position-request-received">
          {p.requestReceived}
        </p>
      )}

      <RouteProgress
        fraction={fraction}
        depart={ville(depart)}
        arrivee={ville(arrivee)}
        libelle={interpolate(p.routeA11y, { n: Math.round(fraction * 100) })}
      />

      {/* `key` sur la date du relevé : une nouvelle position rejoue l'entrée
          du bloc, ce qui signale le changement sans rien faire clignoter. */}
      {derniere ? (
        <div
          key={derniere.created_at}
          className="flex animate-fade-in-up items-start gap-2"
          role="status"
          aria-atomic="true"
          data-testid="position-summary"
        >
          <MapPin
            className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-700"
            aria-hidden
          />
          <div className="min-w-0">
            <p className="truncate text-[17px] font-extrabold text-neutral-900">
              {interpolate(p.region, { region: ville(derniere.region) })}
            </p>
            <p className="text-[14px] text-neutral-700">
              {distance ? `${distance} · ${fraicheur}` : fraicheur}
            </p>
            {estAncienne(derniere.created_at, maintenant) && (
              <p className="text-[13px] text-neutral-500">{p.stale}</p>
            )}
          </div>
        </div>
      ) : etat.request_pending && estClient ? null : (
        // Demande en cours : le bandeau ci-dessous dit déjà où on en est.
        <p
          className="text-[15px] text-neutral-500"
          data-testid="position-empty"
        >
          {estClient ? p.clientEmpty : p.transporterEmpty}
        </p>
      )}

      {estClient && etat.request_pending && (
        <p className="info-banner" data-testid="position-pending">
          {p.requestPendingHint}
        </p>
      )}

      {/* Bleu, pas orange : l'action principale de l'écran est ailleurs. */}
      <Button
        variant="primary"
        onClick={agir}
        loading={occupe}
        disabled={estClient && (etat.request_pending || attente > 0)}
        data-testid="position-action"
      >
        {libelle}
      </Button>

      <p className="text-[13px] text-neutral-500">
        {estClient ? p.privacyClient : p.privacyTransporter}
      </p>
    </section>
  );
}
