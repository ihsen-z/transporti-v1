"use client";

import { useEffect, useRef, type RefObject } from "react";

/* -------------------------------------------------------------------------- */
/*  useDialogA11y — comportement clavier commun à toute fenêtre superposée     */
/*                                                                            */
/*  Extrait de `components/ui/Modal` pour que les tiroirs latéraux et le      */
/*  recadreur d'image, dont la forme ne convient pas à `Modal`, partagent     */
/*  exactement la même logique au lieu de la recopier :                       */
/*    - focus posé dans le panneau à l'ouverture ;                            */
/*    - focus rendu à l'élément d'origine à la fermeture ;                    */
/*    - Échap ferme ;                                                         */
/*    - Tab reste dans le panneau (piège de focus).                           */
/*                                                                            */
/*  Le rôle et le nom accessibles (`role="dialog"`, `aria-modal`,             */
/*  `aria-label` ou `aria-labelledby`) restent à poser par l'appelant sur     */
/*  l'élément qui reçoit `panelRef`.                                          */
/* -------------------------------------------------------------------------- */

const FOCUSABLES =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Pile des fenêtres ouvertes. Quand une fenêtre en ouvre une autre (un tiroir
// qui ouvre une confirmation), seule celle du dessus doit répondre au clavier :
// sans cela, Échap fermerait les deux d'un coup.
const pile: symbol[] = [];

interface DialogA11yOptions {
  open: boolean;
  onClose: () => void;
  /** Bloque Échap pendant une action en cours (envoi, enregistrement). */
  closeDisabled?: boolean;
}

export function useDialogA11y<T extends HTMLElement = HTMLDivElement>({
  open,
  onClose,
  closeDisabled = false,
}: DialogA11yOptions): RefObject<T> {
  const panelRef = useRef<T>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Les appelants passent souvent une fonction recréée à chaque rendu : on la
  // garde dans une référence pour ne pas réabonner l'écouteur à chaque fois.
  const onCloseRef = useRef(onClose);
  const closeDisabledRef = useRef(closeDisabled);
  useEffect(() => {
    onCloseRef.current = onClose;
    closeDisabledRef.current = closeDisabled;
  });

  // Focus initial dans le panneau + retour du focus à la fermeture.
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const premier = panel?.querySelector<HTMLElement>(FOCUSABLES);
    // Sans élément focalisable, le panneau lui-même prend le focus
    // (il doit alors porter tabIndex={-1}).
    (premier ?? panel)?.focus();
    return () => previousFocusRef.current?.focus();
  }, [open]);

  // Échap + piège de focus, réservés à la fenêtre du dessus de la pile.
  useEffect(() => {
    if (!open) return;
    const jeton = Symbol("dialog");
    pile.push(jeton);

    const handler = (e: KeyboardEvent) => {
      if (pile[pile.length - 1] !== jeton) return;
      if (e.key === "Escape") {
        if (!closeDisabledRef.current) onCloseRef.current();
        return;
      }
      const panel = panelRef.current;
      if (e.key !== "Tab" || !panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLES),
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const actif = document.activeElement;
      // Le focus est sorti du panneau (clic sur le voile) : on l'y ramène.
      if (!panel.contains(actif)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && actif === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && actif === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      const index = pile.indexOf(jeton);
      if (index !== -1) pile.splice(index, 1);
    };
  }, [open]);

  return panelRef;
}

export default useDialogA11y;
