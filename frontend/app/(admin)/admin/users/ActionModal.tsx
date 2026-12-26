"use client";

import { useId } from "react";
import { type AdminUser } from "@/lib/services/types";
import { Ban, CheckCircle, KeyRound, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useI18n } from "@/lib/i18n/useAppI18n";

// roleTabs moved inside component for i18n

/* -------------------------------------------------------------------------- */
/*  Confirmation Modal                                                         */
/* -------------------------------------------------------------------------- */

export type ModalAction = "suspend" | "activate" | "resetPassword" | null;

export interface ActionModalProps {
  action: ModalAction;
  user: AdminUser | null;
  reason: string;
  onReasonChange: (v: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  loading: boolean;
}

export function ActionModal({
  action,
  user,
  reason,
  onReasonChange,
  onConfirm,
  onClose,
  loading,
}: ActionModalProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { t } = useI18n();
  if (!action || !user) return null;

  const config = {
    suspend: {
      title: "Suspendre l'utilisateur",
      description: `Êtes-vous sûr de vouloir suspendre le compte de ${user.name} (${user.email}) ? L'utilisateur ne pourra plus se connecter.`,
      confirmLabel: "Suspendre",
      confirmClass: "bg-error-600 hover:bg-red-700 text-white",
      icon: <Ban className="w-6 h-6 text-error-500" />,
      showReason: true,
    },
    activate: {
      title: "Réactiver l'utilisateur",
      description: `Réactiver le compte de ${user.name} (${user.email}) ? L'utilisateur pourra à nouveau se connecter.`,
      confirmLabel: "Réactiver",
      confirmClass: "bg-green-600 hover:bg-green-700 text-white",
      icon: <CheckCircle className="w-6 h-6 text-green-500" />,
      showReason: false,
    },
    resetPassword: {
      title: "Réinitialiser le mot de passe",
      description: `Générer un nouveau mot de passe temporaire pour ${user.name} (${user.email}) ? L'ancien mot de passe sera invalidé.`,
      confirmLabel: "Réinitialiser",
      confirmClass: "bg-amber-600 hover:bg-amber-700 text-white",
      icon: <KeyRound className="w-6 h-6 text-warning-500" />,
      showReason: false,
    },
  };

  const c = config[action];

  return (
    // `Modal` apporte le rôle, le nom accessible, Échap, le piège de focus et
    // le retour du focus ; `bare` garde l'en-tête et le pied d'origine.
    <Modal
      open
      bare
      labelledBy={`${uid}-titre`}
      onClose={onClose}
      closeDisabled={loading}
      size="md"
      panelClassName="dark:bg-[#1e293b] border border-neutral-200 dark:border-neutral-700"
    >
      <>
        {/* Header */}
        <div className="flex items-center gap-3 p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div className="p-2 bg-app dark:bg-neutral-800 rounded-chip">
            {c.icon}
          </div>
          <div className="flex-1">
            <h3
              id={`${uid}-titre`}
              className="font-bold text-lg text-neutral-900 dark:text-white"
            >
              {c.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label={t.common.close}
            className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-neutral-400" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-4">
          <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
            {c.description}
          </p>

          {c.showReason && (
            <div>
              <label
                htmlFor={`${uid}-raison`}
                className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1"
              >
                Raison (optionnel)
              </label>
              <textarea
                id={`${uid}-raison`}
                value={reason}
                onChange={(e) => onReasonChange(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-xl text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                placeholder="Raison de la suspension..."
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-line dark:border-neutral-700 bg-neutral-50 dark:bg-[#0f172a]">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2.5 text-sm font-medium text-neutral-600 dark:text-neutral-300 bg-surface dark:bg-[#1e293b] border border-neutral-300 dark:border-neutral-600 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-2.5 text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 ${c.confirmClass}`}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                En cours...
              </span>
            ) : (
              c.confirmLabel
            )}
          </button>
        </div>
      </>
    </Modal>
  );
}
