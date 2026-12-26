import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';
import { getWakeState, subscribeWake, type WakeState } from './serverWake';

/**
 * Pourquoi un appel vient d'échouer sans réponse, quand on le sait :
 * - `offline`  l'appareil n'a pas de réseau ;
 * - `waking`   le serveur se réveille (voir serverWake.ts) ;
 * - `null`     aucune cause connue : l'écran garde son message habituel.
 */
export type ConnectionIssue = 'offline' | 'waking' | null;

const subscribeOnline = (listener: () => void) => onlineManager.subscribe(listener);
const isOnline = () => onlineManager.isOnline();

export function useWakeState(): WakeState {
  return useSyncExternalStore(subscribeWake, getWakeState, getWakeState);
}

export function useConnectionIssue(): ConnectionIssue {
  const online = useSyncExternalStore(subscribeOnline, isOnline, isOnline);
  const wake = useWakeState();
  // Hors réseau d'abord : sans réseau, l'état du serveur est inconnaissable.
  if (!online) return 'offline';
  return wake.status === 'waking' ? 'waking' : null;
}
