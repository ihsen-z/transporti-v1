import axios, { isAxiosError } from 'axios';
import { env } from '@/core/env';

// Réveil du serveur.
//
// L'hébergement de production endort le serveur après une période sans
// visite : le premier appel met alors 30 à 60 secondes à répondre (41 s
// mesurées). Sans ce module, l'application concluait « Connexion impossible »
// au bout de 15 s, sur un serveur parfaitement sain.
//
// Module volontairement sans React : un état, des transitions, des abonnés.
// Les écrans le lisent par `useConnectionIssue`, React Query par `queryRetry`.

/**
 * - `idle`        le réveil n'a jamais été lancé (tests, tout premier instant)
 * - `waking`      l'appel `/ping/` est parti et n'a pas encore répondu
 * - `awake`       le serveur a répondu
 * - `unreachable` `/ping/` a échoué : ce n'est plus un réveil, c'est une panne
 */
export type WakeStatus = 'idle' | 'waking' | 'awake' | 'unreachable';

export interface WakeState {
  status: WakeStatus;
  /** Le réveil dure assez pour mériter d'être annoncé à l'utilisateur. */
  slow: boolean;
}

/** Délai laissé à `/ping/` : le réveil le plus long observé reste en dessous. */
export const WAKE_PING_TIMEOUT_MS = 60_000;
/** En dessous de ce délai, le serveur était éveillé : rien à annoncer. */
export const WAKE_NOTICE_DELAY_MS = 5_000;

// `/ping/` vit à la RACINE du serveur (transporti_core/urls.py), pas sous
// `/api/v1/` : il ne touche ni la base ni l'authentification.
export const PING_URL = `${env.apiBaseUrl.replace(/\/api\/v1$/, '')}/ping/`;

let state: WakeState = { status: 'idle', slow: false };
let noticeTimer: ReturnType<typeof setTimeout> | null = null;
// Un `/ping/` plus ancien ne doit pas écraser le verdict d'un plus récent.
let generation = 0;
const listeners = new Set<() => void>();

function setState(next: WakeState): void {
  if (next.status === state.status && next.slow === state.slow) return;
  state = next;
  listeners.forEach((listener) => listener());
}

function clearNoticeTimer(): void {
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeTimer = null;
}

export function getWakeState(): WakeState {
  return state;
}

export function isServerWaking(): boolean {
  return state.status === 'waking';
}

export function subscribeWake(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Lance `/ping/` sans rien bloquer. Un seul appel à la fois : relancer pendant
 * un réveil en cours rend la même promesse d'état.
 */
export async function wakeServer(): Promise<WakeStatus> {
  if (state.status === 'waking') return state.status;

  const mine = ++generation;
  setState({ status: 'waking', slow: false });
  clearNoticeTimer();
  noticeTimer = setTimeout(() => {
    if (mine === generation && getWakeState().status === 'waking') {
      setState({ status: 'waking', slow: true });
    }
  }, WAKE_NOTICE_DELAY_MS);

  let verdict: WakeStatus;
  try {
    // axios « nu » : pas de jeton, pas d'intercepteur, pas de rejeu sur 401.
    await axios.get(PING_URL, { timeout: WAKE_PING_TIMEOUT_MS });
    verdict = 'awake';
  } catch {
    verdict = 'unreachable';
  }

  // Une vraie réponse de l'API (markServerAwake) ou un ping plus récent a pu
  // trancher entre-temps : on ne revient pas sur leur verdict.
  // (`getWakeState()` et non `state` : TypeScript croit l'état figé depuis le
  // test du début de fonction, alors qu'il a pu changer pendant l'attente.)
  if (mine === generation && getWakeState().status === 'waking') {
    clearNoticeTimer();
    setState({ status: verdict, slow: false });
  }
  return getWakeState().status;
}

/** Une réponse de l'API est arrivée : le serveur est debout, quoi qu'en dise le ping. */
export function markServerAwake(): void {
  if (state.status === 'awake' || state.status === 'idle') return;
  generation += 1;
  clearNoticeTimer();
  setState({ status: 'awake', slow: false });
}

/**
 * Un appel JSON a dépassé son délai alors que le serveur était réputé éveillé :
 * il s'est probablement rendormi (application laissée en arrière-plan). On
 * relance le réveil, ce qui rétablit le message et la reprise des lectures.
 */
export function noteRequestTimeout(): void {
  if (state.status === 'awake') void wakeServer();
}

/** Le réseau revient après un verdict « injoignable » : on redonne sa chance au serveur. */
export function retryWakeIfUnreachable(): void {
  if (state.status === 'unreachable') void wakeServer();
}

/**
 * Vrai pour une requête qui n'a reçu AUCUNE réponse (délai dépassé, réseau
 * coupé). Reconnaît l'erreur axios brute des lectures et les erreurs métier des
 * mutations, qui normalisent toutes ce cas en `kind: 'network'`.
 */
export function isTransportFailure(error: unknown): boolean {
  if (isAxiosError(error)) return !error.response;
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { kind?: unknown }).kind === 'network'
  );
}

// ── Reprise des LECTURES (queries) ──────────────────────────────────────────
// Les mutations ne passent jamais par ici : rejouer seule une action
// (accepter, livrer, payer) risquerait de l'exécuter deux fois.

/** Assez de reprises pour couvrir un réveil d'une minute avec un délai de 15 s. */
export const WAKE_MAX_RETRIES = 6;
const DEFAULT_MAX_RETRIES = 1;

export function queryRetry(failureCount: number, error: unknown): boolean {
  if (isServerWaking() && isTransportFailure(error)) {
    return failureCount < WAKE_MAX_RETRIES;
  }
  return failureCount < DEFAULT_MAX_RETRIES;
}

/** Délai progressif : 2 s, 4 s, 8 s puis 10 s pendant un réveil. */
export function queryRetryDelay(attemptIndex: number): number {
  if (isServerWaking()) return Math.min(2_000 * 2 ** attemptIndex, 10_000);
  // Hors réveil : la progression par défaut de React Query.
  return Math.min(1_000 * 2 ** attemptIndex, 30_000);
}

/** Réservé aux tests : remet le module dans son état de départ. */
export function resetServerWakeForTests(): void {
  generation += 1;
  clearNoticeTimer();
  state = { status: 'idle', slow: false };
  listeners.clear();
}
