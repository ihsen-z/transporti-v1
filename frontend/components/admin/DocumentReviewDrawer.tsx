"use client";

import { useState, useEffect, useCallback, useId } from "react";
import { Modal } from "@/components/ui/Modal";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useI18n } from "@/lib/i18n/useAppI18n";
import {
  getTransporterDocuments,
  reviewDocument,
  type AdminDocument,
  type TransporterDocumentsResponse,
} from "@/lib/services/admin";
import { getApiErrorReason } from "@/lib/api/client";
import { useToast } from "@/components/ui/Toast";
import { getMediaUrl } from "@/lib/imageUtils";
import { formatDate } from "@/lib/format";
import {
  X,
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  Eye,
  Shield,
  AlertTriangle,
  Loader2,
  ExternalLink,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types & Config                                                             */
/* -------------------------------------------------------------------------- */

interface DocumentReviewDrawerProps {
  profileId: number;
  onClose: () => void;
  onStatusChanged?: () => void;
}

const docStatusConfig = {
  approved: {
    icon: CheckCircle,
    label: "Approuvé",
    bg: "bg-green-50 border-green-200",
    text: "text-green-700",
    badge: "bg-green-100 text-green-700",
  },
  rejected: {
    icon: XCircle,
    label: "Rejeté",
    bg: "bg-error-50 border-error-200",
    text: "text-error-700",
    badge: "bg-error-100 text-error-700",
  },
  pending: {
    icon: Clock,
    label: "En attente",
    bg: "bg-orange-50 border-orange-200",
    text: "text-orange-700",
    badge: "bg-orange-100 text-orange-700",
  },
};

const profileStatusLabels: Record<string, { label: string; color: string }> = {
  UNVERIFIED: {
    label: "Non vérifié",
    color: "bg-neutral-100 text-neutral-600",
  },
  PENDING: { label: "En attente", color: "bg-orange-100 text-orange-700" },
  PARTIALLY_REVIEWED: {
    label: "Partiellement vérifié",
    color: "bg-blue-50 text-blue-700",
  },
  VERIFIED: { label: "Vérifié", color: "bg-green-100 text-green-700" },
  REJECTED: { label: "Rejeté", color: "bg-error-100 text-error-700" },
  SUSPENDED: { label: "Suspendu", color: "bg-neutral-200 text-neutral-800" },
};

function getDocStatus(doc: AdminDocument): "approved" | "rejected" | "pending" {
  if (doc.isValid) return "approved";
  if (doc.rejectionReason) return "rejected";
  return "pending";
}

function isImageFile(url: string): boolean {
  return /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
}

/* -------------------------------------------------------------------------- */
/*  Recto/Verso Grouping Logic                                                 */
/* -------------------------------------------------------------------------- */

// Define which document types form recto/verso pairs
const DOC_PAIR_MAP: Record<
  string,
  { groupLabel: string; side: "recto" | "verso" }
> = {
  CIN_FRONT: { groupLabel: "Carte d'identité", side: "recto" },
  CIN_BACK: { groupLabel: "Carte d'identité", side: "verso" },
  LICENSE_FRONT: { groupLabel: "Permis de conduire", side: "recto" },
  LICENSE_BACK: { groupLabel: "Permis de conduire", side: "verso" },
  CARTE_GRISE_FRONT: { groupLabel: "Carte grise", side: "recto" },
  CARTE_GRISE_BACK: { groupLabel: "Carte grise", side: "verso" },
  INSURANCE_FRONT: { groupLabel: "Assurance véhicule", side: "recto" },
  INSURANCE_BACK: { groupLabel: "Assurance véhicule", side: "verso" },
  // Legacy (standalone)
  CARTE_GRISE: { groupLabel: "Carte grise (ancien)", side: "recto" },
  INSURANCE: { groupLabel: "Assurance (ancien)", side: "recto" },
  LICENSE: { groupLabel: "Licence pro (ancien)", side: "recto" },
  SELFIE: { groupLabel: "Selfie", side: "recto" },
};

interface DocGroup {
  groupLabel: string;
  recto?: AdminDocument;
  verso?: AdminDocument;
}

function groupDocuments(docs: AdminDocument[]): DocGroup[] {
  const groupMap = new Map<string, DocGroup>();

  for (const doc of docs) {
    const pairInfo = DOC_PAIR_MAP[doc.documentType];
    if (!pairInfo) {
      // Unknown type — show standalone
      groupMap.set(`standalone_${doc.id}`, {
        groupLabel: doc.documentTypeLabel,
        recto: doc,
      });
      continue;
    }

    const key = pairInfo.groupLabel;
    if (!groupMap.has(key)) {
      groupMap.set(key, { groupLabel: key });
    }
    const group = groupMap.get(key)!;
    if (pairInfo.side === "recto") {
      group.recto = doc;
    } else {
      group.verso = doc;
    }
  }

  return Array.from(groupMap.values());
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export default function DocumentReviewDrawer({
  profileId,
  onClose,
  onStatusChanged,
}: DocumentReviewDrawerProps) {
  const [data, setData] = useState<TransporterDocumentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [rejectDocId, setRejectDocId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const { t } = useI18n();
  const uid = useId();
  // Le tiroir et l'aperçu d'image gardent leur forme mais partagent le clavier
  // de `Modal`. La pile du hook réserve Échap à la fenêtre du dessus : fermer
  // l'aperçu ne ferme pas le tiroir.
  const tiroirRef = useDialogA11y<HTMLDivElement>({ open: true, onClose });
  const apercuRef = useDialogA11y<HTMLDivElement>({
    open: previewUrl !== null,
    onClose: () => setPreviewUrl(null),
  });
  // Même sortie pour « Annuler », Échap et la croix : le motif est effacé.
  const fermerRejet = () => {
    setRejectDocId(null);
    setRejectReason("");
  };
  const { showToast } = useToast();

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getTransporterDocuments(profileId);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleApprove = async (docId: number) => {
    setActionLoading(docId);
    try {
      const result = await reviewDocument(docId, "approve");
      // Update local state
      if (data) {
        setData({
          ...data,
          verificationStatus: result.profileStatus,
          documents: data.documents.map((d) =>
            d.id === docId ? result.document : d,
          ),
        });
      }
      onStatusChanged?.();
    } catch (err) {
      showToast(
        "error",
        getApiErrorReason(err) ??
          `Erreur: ${err instanceof Error ? err.message : "Erreur inconnue"}`,
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!rejectDocId || !rejectReason.trim()) return;
    setActionLoading(rejectDocId);
    try {
      const result = await reviewDocument(rejectDocId, "reject", rejectReason);
      if (data) {
        setData({
          ...data,
          verificationStatus: result.profileStatus,
          documents: data.documents.map((d) =>
            d.id === rejectDocId ? result.document : d,
          ),
        });
      }
      onStatusChanged?.();
    } catch (err) {
      showToast(
        "error",
        getApiErrorReason(err) ??
          `Erreur: ${err instanceof Error ? err.message : "Erreur inconnue"}`,
      );
    } finally {
      setActionLoading(null);
      setRejectDocId(null);
      setRejectReason("");
    }
  };

  const currentProfileStatus = data?.verificationStatus
    ? profileStatusLabels[data.verificationStatus] || {
        label: data.verificationStatus,
        color: "bg-neutral-100 text-neutral-600",
      }
    : null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 animate-overlay-in bg-black/40 z-50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div
        ref={tiroirRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-titre`}
        className="animate-slide-in-r fixed right-0 top-0 h-full w-full max-w-xl bg-white shadow-2xl z-50 flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Shield className="w-5 h-5 text-blue-700" />
            </div>
            <div>
              <h2
                id={`${uid}-titre`}
                className="text-[17px] font-extrabold tracking-heading text-ink-900"
              >
                Vérification des documents
              </h2>
              {data && (
                <p className="text-sm text-neutral-500">
                  {data.transporterName}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-2 rounded-lg hover:bg-neutral-100 transition-colors"
          >
            <X className="w-5 h-5 text-neutral-400" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Loading */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="w-8 h-8 text-brand-600 animate-spin mb-4" />
              <p className="text-neutral-500">Chargement des documents...</p>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="bg-error-50 border border-error-200 rounded-xl p-4 text-error-700 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Data loaded */}
          {data && !loading && (
            <>
              {/* Profile Summary */}
              <div className="bg-neutral-50 rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-neutral-500">Transporteur</p>
                    <p className="font-semibold text-neutral-900">
                      {data.transporterName}
                    </p>
                    <p className="text-xs text-neutral-400">
                      {data.transporterEmail}
                    </p>
                  </div>
                  {currentProfileStatus && (
                    <span
                      className={`px-3 py-1.5 rounded-full text-xs font-medium ${currentProfileStatus.color}`}
                    >
                      {currentProfileStatus.label}
                    </span>
                  )}
                </div>

                {/* Progress */}
                <div>
                  <div className="flex items-center justify-between text-xs text-neutral-500 mb-1">
                    <span>Progression de la vérification</span>
                    <span>
                      {data.documents.filter((d) => d.isValid).length}/
                      {data.documents.length} approuvés
                    </span>
                  </div>
                  <div className="w-full bg-neutral-200 rounded-full h-2">
                    <div
                      className="bg-green-500 rounded-full h-2 transition-all duration-300"
                      style={{
                        width:
                          data.documents.length > 0
                            ? `${(data.documents.filter((d) => d.isValid).length / data.documents.length) * 100}%`
                            : "0%",
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Empty state */}
              {data.documents.length === 0 && (
                <div className="text-center py-12">
                  <FileText className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                  <p className="text-neutral-500">Aucun document soumis</p>
                  <p className="text-xs text-neutral-400 mt-1">
                    Ce transporteur n&apos;a pas encore uploadé de documents
                  </p>
                </div>
              )}

              {/* Document List — Grouped Recto/Verso */}
              {groupDocuments(data.documents).map((group) => {
                const renderDocCard = (
                  doc: AdminDocument | undefined,
                  sideLabel: string,
                ) => {
                  if (!doc) {
                    return (
                      <div className="flex-1 min-w-0 border-2 border-dashed border-neutral-200 rounded-lg p-4 flex flex-col items-center justify-center text-center">
                        <FileText className="w-6 h-6 text-neutral-300 mb-1" />
                        <p className="text-xs text-neutral-400">{sideLabel}</p>
                        <p className="text-[10px] text-neutral-300">
                          Non soumis
                        </p>
                      </div>
                    );
                  }

                  const status = getDocStatus(doc);
                  const cfg = docStatusConfig[status];
                  const StatusIcon = cfg.icon;
                  const fileUrl = doc.fileUrl || "";

                  return (
                    <div
                      className={`flex-1 min-w-0 border rounded-lg p-3 transition-all ${cfg.bg}`}
                    >
                      {/* Side label + Status */}
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider">
                          {sideLabel}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${cfg.badge}`}
                        >
                          <StatusIcon className="w-2.5 h-2.5" />
                          {cfg.label}
                        </span>
                      </div>

                      {/* Preview */}
                      {fileUrl && (
                        <div className="mb-2">
                          {isImageFile(fileUrl) ? (
                            <button
                              onClick={() => setPreviewUrl(fileUrl)}
                              className="w-full h-24 bg-white rounded-chip border border-neutral-200 overflow-hidden relative group cursor-pointer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={getMediaUrl(fileUrl)}
                                alt={doc.documentTypeLabel}
                                className="w-full h-full object-contain"
                              />
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                                <Eye className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>
                            </button>
                          ) : (
                            <a
                              href={getMediaUrl(fileUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 px-2 py-1.5 bg-white rounded-chip border border-neutral-200 text-xs text-brand-600 hover:bg-brand-600/5 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              PDF
                            </a>
                          )}
                        </div>
                      )}

                      {/* Rejection Reason */}
                      {doc.rejectionReason && (
                        <div className="bg-error-100 rounded-chip px-2 py-1.5 mb-2 flex items-start gap-1.5">
                          <AlertTriangle className="w-3 h-3 text-error-500 flex-shrink-0 mt-0.5" />
                          <p className="text-[10px] text-error-700">
                            {doc.rejectionReason}
                          </p>
                        </div>
                      )}

                      {/* Reviewed info */}
                      {doc.reviewedAt && (
                        <p className="text-[10px] text-neutral-400 mb-2">
                          Par {doc.reviewedBy || "Admin"} ·{" "}
                          {formatDate(doc.reviewedAt)}
                        </p>
                      )}

                      {/* Actions */}
                      <div className="flex gap-1.5">
                        {status !== "approved" && (
                          <button
                            onClick={() => handleApprove(doc.id)}
                            disabled={actionLoading === doc.id}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-green-600 text-white rounded-chip text-[10px] font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
                          >
                            {actionLoading === doc.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <CheckCircle className="w-3 h-3" />
                            )}
                            OK
                          </button>
                        )}
                        {status !== "rejected" && (
                          <button
                            onClick={() => setRejectDocId(doc.id)}
                            disabled={actionLoading === doc.id}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-error-600 text-white rounded-chip text-[10px] font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
                          >
                            <XCircle className="w-3 h-3" />
                            Non
                          </button>
                        )}
                        {status === "approved" && (
                          <p className="flex-1 text-center text-[10px] text-green-600 font-medium py-1.5">
                            ✓ Approuvé
                          </p>
                        )}
                      </div>
                    </div>
                  );
                };

                return (
                  <div key={group.groupLabel} className="flex flex-col gap-2">
                    {/* Group Header */}
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-brand-600" />
                      <h4 className="text-sm font-semibold text-neutral-800">
                        {group.groupLabel}
                      </h4>
                    </div>

                    {/* Recto / Verso Side by Side */}
                    <div className="flex gap-3">
                      {renderDocCard(group.recto, "Recto")}
                      {group.verso !== undefined ||
                      (!group.verso &&
                        DOC_PAIR_MAP[group.recto?.documentType || ""]?.side ===
                          "recto" &&
                        [
                          "CIN_FRONT",
                          "LICENSE_FRONT",
                          "CARTE_GRISE_FRONT",
                          "INSURANCE_FRONT",
                        ].includes(group.recto?.documentType || ""))
                        ? renderDocCard(group.verso, "Verso")
                        : null}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>

      {/* Reject Modal */}
      {rejectDocId !== null && (
        <Modal
          open
          bare
          labelledBy={`${uid}-rejet`}
          onClose={fermerRejet}
          closeDisabled={actionLoading !== null}
          size="md"
          layer="over"
        >
          <div className="p-6">
            <h3
              id={`${uid}-rejet`}
              className="text-[17px] font-extrabold tracking-heading text-ink-900 mb-2"
            >
              Rejeter le document
            </h3>
            <p id={`${uid}-consigne`} className="text-sm text-neutral-500 mb-4">
              Indiquez la raison du rejet. Le transporteur sera notifié.
            </p>
            <textarea
              aria-labelledby={`${uid}-consigne`}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Raison du rejet (ex: Document illisible, date expirée...)"
              rows={3}
              className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-transparent resize-none"
              autoFocus
            />
            <div className="flex gap-3 mt-4">
              <button
                type="button"
                onClick={fermerRejet}
                className="flex-1 bg-neutral-100 text-neutral-700 py-2.5 rounded-xl font-medium hover:bg-neutral-200 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleReject}
                disabled={!rejectReason.trim() || actionLoading !== null}
                className="flex-1 bg-error-600 text-white py-2.5 rounded-xl font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading ? "En cours..." : "Confirmer le rejet"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Image Preview Modal */}
      {previewUrl && (
        <div
          className="fixed inset-0 animate-overlay-in bg-black/80 z-[60] flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setPreviewUrl(null)}
        >
          <div
            ref={apercuRef}
            role="dialog"
            aria-modal="true"
            aria-label="Prévisualisation du document"
            className="animate-dialog-in relative max-w-3xl max-h-[80vh]"
          >
            <button
              type="button"
              onClick={() => setPreviewUrl(null)}
              aria-label={t.common.close}
              className="absolute -top-10 end-0 text-white/80 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getMediaUrl(previewUrl)}
              alt="Prévisualisation du document"
              className="max-w-full max-h-[80vh] rounded-xl shadow-2xl object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}
