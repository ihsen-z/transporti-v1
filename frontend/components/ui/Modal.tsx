"use client";

import React, { useId } from "react";
import { X } from "lucide-react";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { useDialogA11y } from "@/hooks/useDialogA11y";

/* -------------------------------------------------------------------------- */
/*  Modal — dialogue générique accessible                                      */
/*                                                                            */
/*  Généralise le pattern de ConfirmModal (role="dialog", aria-modal,          */
/*  Escape, focus initial, retour de focus) pour tout contenu libre.          */
/*  max-h + overflow-y : le pied de modale reste atteignable même avec        */
/*  le clavier virtuel mobile ouvert.                                         */
/*                                                                            */
/*  La logique clavier (focus, Échap, piège de Tab) vit dans                  */
/*  `hooks/useDialogA11y`, partagée avec les tiroirs latéraux.                */
/*                                                                            */
/*  `bare` : pour une fenêtre qui a déjà son propre en-tête (bandeau de       */
/*  couleur, icône, sous-titre) et son propre pied. `Modal` ne fournit alors  */
/*  que le voile, le rôle, le nom accessible et le clavier ; l'appelant       */
/*  dessine tout l'intérieur du panneau.                                      */
/* -------------------------------------------------------------------------- */

interface ModalBaseProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Pied de modale (boutons d'action) */
  footer?: React.ReactNode;
  /** Empêche la fermeture (Escape/backdrop/croix) pendant une action */
  closeDisabled?: boolean;
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
  /**
   * Un clic sur le voile ferme la fenêtre. Désactivé par défaut : dans un
   * formulaire, un clic à côté ne doit pas faire perdre la saisie.
   */
  closeOnBackdrop?: boolean;
  /** `over` : fenêtre ouverte par-dessus une autre (tiroir, modale). */
  layer?: "base" | "over";
  /** Sélecteur de test posé sur le panneau. */
  testId?: string;
}

/** Fenêtre standard : `Modal` dessine l'en-tête (titre + croix) et le pied. */
interface ModalStandardProps extends ModalBaseProps {
  bare?: false;
  title: string;
  labelledBy?: undefined;
  panelClassName?: undefined;
}

/**
 * Panneau nu : ni en-tête, ni marges, ni pied fournis par `Modal`.
 * Le nom accessible vient du titre déjà affiché par l'appelant
 * (`labelledBy` = son id) ou, à défaut, de `title` (aria-label, non affiché).
 */
interface ModalBareProps extends ModalBaseProps {
  bare: true;
  title?: string;
  labelledBy?: string;
  /** Classes ajoutées au panneau (fond du thème sombre, filet). */
  panelClassName?: string;
}

export type ModalProps = ModalStandardProps | ModalBareProps;

const SIZE_CLASSES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
} as const;

// Au-dessus du menu du bas et de la barre d'action (`z-fixed`), qui
// recouvraient les boutons des fenêtres sur téléphone.
const LAYER_CLASSES = {
  base: "z-modal",
  over: "z-popover",
} as const;

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  closeDisabled = false,
  size = "md",
  bare = false,
  closeOnBackdrop = false,
  layer = "base",
  testId,
  labelledBy,
  panelClassName = "",
}: ModalProps) {
  const { t } = useAppI18n();
  // Identifiant du titre : unique, car deux modales peuvent coexister.
  const titleId = useId();
  const panelRef = useDialogA11y<HTMLDivElement>({
    open,
    onClose,
    closeDisabled,
  });

  if (!open) return null;

  // Le conteneur du dialogue recouvre le voile : c'est donc lui qui reçoit le
  // clic « à côté ». On ne ferme que si le clic vise le conteneur lui-même,
  // pas un élément du panneau.
  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (closeOnBackdrop && !closeDisabled && e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 ${LAYER_CLASSES[layer]} bg-[#0E2058]/45 animate-fade-in`}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={bare ? labelledBy : titleId}
        aria-label={bare && !labelledBy ? title : undefined}
        onClick={handleBackdropClick}
        className={`fixed inset-0 ${LAYER_CLASSES[layer]} flex items-end sm:items-center justify-center sm:p-4`}
      >
        <div
          ref={panelRef}
          data-testid={testId}
          // Reçoit le focus quand le panneau n'a aucun élément focalisable.
          tabIndex={-1}
          className={`bg-surface w-full ${SIZE_CLASSES[size]} flex flex-col max-h-[90dvh] shadow-2xl
            rounded-sheet rounded-b-none animate-sheet-up
            sm:rounded-card sm:animate-scale-in focus:outline-none
            ${bare ? `overflow-y-auto ${panelClassName}` : ""}`}
        >
          {bare ? (
            children
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-3">
                <h3
                  id={titleId}
                  className="text-[17px] font-extrabold tracking-heading text-ink-900"
                >
                  {title}
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={closeDisabled}
                  aria-label={t.common.close}
                  className="grid h-9 w-9 place-items-center rounded-chip text-ink-300 transition-colors hover:bg-app hover:text-ink-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>

              {/* Body — scrollable */}
              <div className="px-6 pb-4 overflow-y-auto">{children}</div>

              {/* Footer */}
              {footer && (
                <div className="flex gap-3 border-t border-line px-6 pb-6 pt-4">
                  {footer}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

export default Modal;
