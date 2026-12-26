"use client";

import { useState, useEffect, useId } from "react";
import { formatDate } from "@/lib/format";
import { editUser } from "@/lib/services/admin";
import {
  X,
  AlertTriangle,
  Eye,
  Briefcase,
  Star,
  Pencil,
  Loader2,
  Save,
} from "lucide-react";
import { getErrorMessage } from "@/lib/api/client";
import { getAdminUserDetail } from "@/lib/services/admin";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useI18n } from "@/lib/i18n/useAppI18n";

/* -------------------------------------------------------------------------- */
/*  User Detail Drawer (R5)                                                    */
/* -------------------------------------------------------------------------- */

export interface UserDetail {
  id: number;
  email: string;
  name: string;
  role: string;
  phone: string;
  isActive: boolean;
  dateJoined: string;
  trustScore: number;
  trustLevel: string;
  jobs: { id: number; title: string; status: string; createdAt: string }[];
  disputes: { id: number; reason: string; status: string; createdAt: string }[];
  reviews: { id: number; rating: number; comment: string; createdAt: string }[];
}

export function UserDetailDrawer({
  userId,
  onClose,
  onUserUpdated,
}: {
  userId: number | null;
  onClose: () => void;
  onUserUpdated?: () => void;
}) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { t } = useI18n();
  // Un tiroir n'a pas la forme de `Modal`, mais il en partage le clavier :
  // Échap, piège de focus et retour du focus à la fermeture.
  const tiroirRef = useDialogA11y<HTMLDivElement>({
    open: userId !== null,
    onClose,
  });
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    first_name: "",
    last_name: "",
    phone: "",
    role: "",
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editSuccess, setEditSuccess] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    getAdminUserDetail<UserDetail>(userId)
      .then((data) => setDetail(data))
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [userId]);

  if (!userId) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 animate-overlay-in bg-black/30 z-50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      {/* Drawer */}
      <div
        ref={tiroirRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-titre`}
        className="fixed right-0 top-0 h-full w-full max-w-lg bg-surface dark:bg-[#1e293b] z-50 shadow-2xl overflow-y-auto animate-slide-in-r"
      >
        {/* Header */}
        <div className="sticky top-0 bg-surface dark:bg-[#1e293b] border-b border-line dark:border-neutral-700 px-6 py-4 flex items-center justify-between z-10">
          <h2
            id={`${uid}-titre`}
            className="text-[17px] font-extrabold tracking-heading text-ink-900 dark:text-white flex items-center gap-2"
          >
            <Eye className="w-5 h-5 text-brand-600" />
            Profil Utilisateur
          </h2>
          <div className="flex items-center gap-2">
            {detail && !isEditing && (
              <button
                onClick={() => {
                  const nameParts = (detail.name || "").split(" ");
                  setEditForm({
                    first_name: nameParts[0] || "",
                    last_name: nameParts.slice(1).join(" ") || "",
                    phone: detail.phone || "",
                    role: detail.role || "CLIENT",
                  });
                  setIsEditing(true);
                  setEditSuccess(null);
                  setEditError(null);
                }}
                className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors text-brand-600"
                title="Modifier"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.close}
              className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-neutral-400" />
            </button>
          </div>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
          </div>
        )}

        {!loading && detail && (
          <div className="p-6 flex flex-col gap-6">
            {/* Profile Header */}
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-brand-100 flex items-center justify-center text-brand-600 text-xl font-bold">
                {(detail.name?.[0] || detail.email[0]).toUpperCase()}
              </div>
              <div>
                <h3 className="text-[19px] font-extrabold tracking-heading text-ink-900 dark:text-white">
                  {detail.name}
                </h3>
                <p className="text-sm text-neutral-500">{detail.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      detail.role === "CLIENT"
                        ? "bg-blue-50 text-blue-700"
                        : "bg-blue-50 text-blue-700"
                    }`}
                  >
                    {detail.role === "CLIENT" ? "Client" : "Transporteur"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      detail.isActive
                        ? "bg-green-50 text-green-700"
                        : "bg-error-50 text-error-700"
                    }`}
                  >
                    {detail.isActive ? "Actif" : "Suspendu"}
                  </span>
                </div>
              </div>
            </div>

            {/* Edit Form */}
            {isEditing && (
              <div className="bg-brand-50 dark:bg-brand-900/20 rounded-xl border border-brand-200 dark:border-brand-800 p-4 flex flex-col gap-3">
                <h4 className="text-sm font-bold text-brand-800 dark:text-brand-300 flex items-center gap-2">
                  <Pencil className="w-3.5 h-3.5" />
                  Modifier l&apos;utilisateur
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`${uid}-prenom`}
                      className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                    >
                      Prénom
                    </label>
                    <input
                      id={`${uid}-prenom`}
                      type="text"
                      value={editForm.first_name}
                      onChange={(e) =>
                        setEditForm({ ...editForm, first_name: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-600 rounded-lg text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`${uid}-nom`}
                      className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                    >
                      Nom
                    </label>
                    <input
                      id={`${uid}-nom`}
                      type="text"
                      value={editForm.last_name}
                      onChange={(e) =>
                        setEditForm({ ...editForm, last_name: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-600 rounded-lg text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor={`${uid}-telephone`}
                    className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                  >
                    Téléphone
                  </label>
                  <input
                    id={`${uid}-telephone`}
                    type="text"
                    value={editForm.phone}
                    onChange={(e) =>
                      setEditForm({ ...editForm, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-600 rounded-lg text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${uid}-role`}
                    className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                  >
                    Rôle
                  </label>
                  <select
                    id={`${uid}-role`}
                    value={editForm.role}
                    onChange={(e) =>
                      setEditForm({ ...editForm, role: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-600 rounded-lg text-sm bg-white dark:bg-[#0f172a] text-neutral-900 dark:text-white focus:ring-2 focus:ring-brand-500"
                  >
                    <option value="CLIENT">Client</option>
                    <option value="TRANSPORTER">Transporteur</option>
                  </select>
                </div>
                {editError && (
                  <p className="text-xs text-error-600 dark:text-error-400 bg-error-50 dark:bg-red-900/20 rounded-lg p-2">
                    {editError}
                  </p>
                )}
                {editSuccess && (
                  <p className="text-xs text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 rounded-lg p-2">
                    {editSuccess}
                  </p>
                )}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      setEditError(null);
                    }}
                    disabled={editLoading}
                    className="px-3 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={async () => {
                      setEditLoading(true);
                      setEditError(null);
                      try {
                        const result = await editUser(detail.id, editForm);
                        setEditSuccess(result.message);
                        setIsEditing(false);
                        // Refresh detail
                        const refreshed = await getAdminUserDetail<UserDetail>(
                          detail.id,
                        );
                        setDetail(refreshed);
                        onUserUpdated?.();
                      } catch (err: unknown) {
                        setEditError(
                          getErrorMessage(err) ||
                            "Erreur lors de la modification",
                        );
                      } finally {
                        setEditLoading(false);
                      }
                    }}
                    disabled={editLoading}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 text-white text-xs font-semibold rounded-lg hover:bg-brand-700 transition-colors disabled:opacity-50"
                  >
                    {editLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Enregistrer
                  </button>
                </div>
              </div>
            )}

            {/* Info Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-neutral-50 rounded-xl p-4">
                <p className="text-xs text-neutral-400 uppercase tracking-wide">
                  Téléphone
                </p>
                <p className="text-sm font-semibold text-neutral-800 mt-1">
                  {detail.phone || "—"}
                </p>
              </div>
              <div className="bg-neutral-50 rounded-xl p-4">
                <p className="text-xs text-neutral-400 uppercase tracking-wide">
                  Confiance
                </p>
                <p className="text-sm font-semibold text-neutral-800 mt-1">
                  {detail.trustScore}/100
                  <span className="text-xs text-neutral-400 ms-1">
                    {detail.trustLevel}
                  </span>
                </p>
              </div>
              <div className="bg-neutral-50 rounded-xl p-4">
                <p className="text-xs text-neutral-400 uppercase tracking-wide">
                  Inscrit le
                </p>
                <p className="text-sm font-semibold text-neutral-800 mt-1">
                  {formatDate(detail.dateJoined)}
                </p>
              </div>
              <div className="bg-neutral-50 rounded-xl p-4">
                <p className="text-xs text-neutral-400 uppercase tracking-wide">
                  ID
                </p>
                <p className="text-sm font-semibold text-neutral-800 mt-1">
                  #{detail.id}
                </p>
              </div>
            </div>

            {/* Jobs */}
            <div>
              <h4 className="text-sm font-bold text-neutral-700 flex items-center gap-2 mb-3">
                <Briefcase className="w-4 h-4" />
                Historique Jobs ({detail.jobs.length})
              </h4>
              {detail.jobs.length === 0 ? (
                <p className="text-sm text-neutral-400 italic">Aucun job</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {detail.jobs.slice(0, 10).map((job) => (
                    <div
                      key={job.id}
                      className="flex items-center justify-between bg-neutral-50 rounded-lg px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-800">
                          #{job.id} — {job.title}
                        </p>
                        <p className="text-xs text-neutral-400">
                          {formatDate(job.createdAt)}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-neutral-200 text-neutral-600">
                        {job.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Disputes */}
            <div>
              <h4 className="text-sm font-bold text-neutral-700 flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4" />
                Litiges ({detail.disputes.length})
              </h4>
              {detail.disputes.length === 0 ? (
                <p className="text-sm text-neutral-400 italic">Aucun litige</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {detail.disputes.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between bg-warning-50 rounded-lg px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-800">
                          #{d.id} — {d.reason}
                        </p>
                        <p className="text-xs text-neutral-400">
                          {formatDate(d.createdAt)}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-200 text-warning-800">
                        {d.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Reviews */}
            <div>
              <h4 className="text-sm font-bold text-neutral-700 flex items-center gap-2 mb-3">
                <Star className="w-4 h-4" />
                Avis ({detail.reviews.length})
              </h4>
              {detail.reviews.length === 0 ? (
                <p className="text-sm text-neutral-400 italic">Aucun avis</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {detail.reviews.map((r) => (
                    <div
                      key={r.id}
                      className="bg-neutral-50 rounded-lg px-3 py-2"
                    >
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= r.rating
                                ? "text-warning-400 fill-warning-400"
                                : "text-neutral-300"
                            }`}
                          />
                        ))}
                        <span className="text-xs text-neutral-400 ms-2">
                          {formatDate(r.createdAt)}
                        </span>
                      </div>
                      {r.comment && (
                        <p className="text-sm text-neutral-600 mt-1">
                          {r.comment}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {!loading && !detail && (
          <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
            <AlertTriangle className="w-10 h-10 mb-2" />
            <p>Impossible de charger le profil</p>
          </div>
        )}
      </div>
    </>
  );
}
