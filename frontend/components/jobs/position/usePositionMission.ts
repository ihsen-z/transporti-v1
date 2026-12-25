"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { getJobDetail } from "@/lib/services/jobDetail";
import { demanderPosition, partagerPosition } from "@/lib/services/position";
import { lirePosition } from "@/lib/position/lirePosition";
import type { PositionState } from "@/lib/types/position";

/** Pourquoi une action n'a pas abouti : la carte en fait une phrase. */
export type ErreurPosition =
  | "permission"
  | "gps"
  | "tooSoon"
  | "state"
  | "generic";

// La mission avance sans que le lecteur touche à rien : on relit en silence.
const RELECTURE_MS = 30_000;
const MINUTE_MS = 60_000;

function erreurDepuis(err: unknown): ErreurPosition {
  if (err instanceof ApiError) {
    if (err.status === 429) return "tooSoon";
    if (err.body?.code === "INVALID_POSITION") return "gps";
    if (err.status === 400) return "state";
  }
  return "generic";
}

/**
 * État et gestes de la carte de position.
 *
 * La carte garde SA copie de la position : relire toute la mission
 * (`relire()` de l'écran) afficherait l'écran de chargement toutes les
 * trente secondes. Ici, seule la position est rafraîchie, sans rien masquer.
 */
export function usePositionMission(jobId: number, initiale: PositionState) {
  const [etat, setEtat] = useState<PositionState>(initiale);
  const [occupe, setOccupe] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());

  // L'écran vient de relire la mission : sa version fait foi.
  useEffect(() => setEtat(initiale), [initiale]);

  // Une position ou une demande vient d'arriver : l'heure se remet à jour
  // avec elle, sinon un délai s'afficherait avec une minute de trop.
  useEffect(() => setMaintenant(Date.now()), [etat]);

  // « il y a 12 min » devient « il y a 13 min » sans réponse du serveur.
  useEffect(() => {
    const minuterie = setInterval(() => setMaintenant(Date.now()), MINUTE_MS);
    return () => clearInterval(minuterie);
  }, []);

  useEffect(() => {
    const relire = async () => {
      if (document.visibilityState !== "visible") return; // onglet caché : rien
      try {
        const mission = await getJobDetail(jobId);
        if (mission.position) setEtat(mission.position);
      } catch {
        // Une relecture manquée n'est pas une erreur à montrer : la suivante suit.
      }
    };
    const minuterie = setInterval(relire, RELECTURE_MS);
    document.addEventListener("visibilitychange", relire);
    return () => {
      clearInterval(minuterie);
      document.removeEventListener("visibilitychange", relire);
    };
  }, [jobId]);

  /** Le client demande la position. Rend l'erreur, ou null si c'est parti. */
  const demander = useCallback(async (): Promise<ErreurPosition | null> => {
    setOccupe(true);
    try {
      setEtat(await demanderPosition(jobId));
      return null;
    } catch (err) {
      return erreurDepuis(err);
    } finally {
      setOccupe(false);
    }
  }, [jobId]);

  /** Le transporteur partage sa position. */
  const partager = useCallback(async (): Promise<ErreurPosition | null> => {
    setOccupe(true);
    try {
      const lecture = await lirePosition();
      if (!lecture.ok)
        return lecture.raison === "refusee" ? "permission" : "gps";
      setEtat(await partagerPosition(jobId, lecture.lat, lecture.lng));
      return null;
    } catch (err) {
      return erreurDepuis(err);
    } finally {
      setOccupe(false);
    }
  }, [jobId]);

  return { etat, occupe, maintenant, demander, partager };
}
