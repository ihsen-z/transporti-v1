"use client";

import React, { useState, useId } from "react";
import {
  Upload,
  CheckCircle,
  AlertCircle,
  FileText,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { ApiError } from "@/lib/api/client";
import { uploadVerificationDocument } from "@/lib/services/trust";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";

/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

export type DocumentCategory =
  | "ID_CARD"
  | "DRIVING_LICENSE"
  | "VEHICLE_REGISTRATION"
  | "INSURANCE";

interface VerificationUploadProps {
  category: DocumentCategory;
  label: string;
  onUploadSuccess: () => void;
}

// Map frontend categories to backend recto/verso document_type
const CATEGORY_TO_BACKEND: Record<
  DocumentCategory,
  { front: string; back: string }
> = {
  ID_CARD: { front: "CIN_FRONT", back: "CIN_BACK" },
  DRIVING_LICENSE: { front: "LICENSE_FRONT", back: "LICENSE_BACK" },
  VEHICLE_REGISTRATION: {
    front: "CARTE_GRISE_FRONT",
    back: "CARTE_GRISE_BACK",
  },
  INSURANCE: { front: "INSURANCE_FRONT", back: "INSURANCE_BACK" },
};

// WS-H — catégories dont le document expire : le backend exige alors une date
// d'expiration future. La CIN ne fait pas partie de cette liste.
const EXPIRING_CATEGORIES = new Set<DocumentCategory>([
  "DRIVING_LICENSE",
  "VEHICLE_REGISTRATION",
  "INSURANCE",
]);

/* -------------------------------------------------------------------------- */
/*  Single Side Upload Sub-component                                           */
/* -------------------------------------------------------------------------- */

interface SideUploadProps {
  sideLabel: string;
  backendType: string;
  onUploadSuccess: () => void;
  // WS-H — date d'expiration (format yyyy-mm-dd) ; requise si `requiresExpiry`.
  expiresAt?: string;
  requiresExpiry?: boolean;
}

function SideUpload({
  sideLabel,
  backendType,
  onUploadSuccess,
  expiresAt,
  requiresExpiry = false,
}: SideUploadProps) {
  const { t } = useAppI18n();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];

      if (selectedFile.size > 5 * 1024 * 1024) {
        setError(t.ecrans.documents.tropGros);
        return;
      }

      setFile(selectedFile);
      setError("");
      setSuccess(false);
    }
  };

  const handleUpload = async () => {
    if (!file || uploading) return;
    // WS-H — bloque l'envoi tant que la date d'expiration requise est absente,
    // pour éviter un aller-retour serveur voué à échouer (400).
    if (requiresExpiry && !expiresAt) {
      setError(t.ecrans.documents.dateManquante);
      return;
    }
    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("document_type", backendType);
      formData.append("document_file", file);
      if (expiresAt) formData.append("expires_at", expiresAt);

      await uploadVerificationDocument(formData);

      setSuccess(true);
      setFile(null);
      onUploadSuccess();
    } catch (err: unknown) {
      console.error("Upload error:", err);

      if (err instanceof ApiError) {
        const body = err.body as Record<string, unknown> | undefined;

        if (err.status === 403) {
          setError(t.ecrans.documents.accesRefuse);
        } else if (err.status === 400 && body) {
          const messages: string[] = [];
          for (const [, val] of Object.entries(body)) {
            if (Array.isArray(val)) {
              messages.push(...val.map((v) => String(v)));
            } else if (typeof val === "string") {
              messages.push(val);
            }
          }
          setError(messages.join(" ") || t.ecrans.documents.invalide);
        } else {
          setError(
            interpolate(t.ecrans.documents.erreurServeur, { code: err.status }),
          );
        }
      } else {
        setError(t.ecrans.commun.erreurReseau);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setSuccess(false);
    setError("");
  };

  return (
    <div className="flex-1 min-w-0">
      <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-2">
        {sideLabel}
      </p>

      {success ? (
        <div className="flex items-center gap-2 p-3 bg-green-50 rounded-tile">
          <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
          <span className="text-sm text-green-700 font-medium">
            {t.ecrans.documents.envoye}
          </span>
          <button
            onClick={handleReset}
            className="ms-auto p-1 rounded text-neutral-400 hover:text-neutral-600 transition-colors"
            title={t.ecrans.documents.remplacer}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label className="block cursor-pointer">
            <div
              className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${
                file
                  ? "border-brand-600/40 bg-brand-600/5"
                  : "border-neutral-200 hover:border-brand-600/30 hover:bg-neutral-50"
              }`}
            >
              <Upload
                className={`w-5 h-5 mx-auto mb-1.5 ${file ? "text-brand-600" : "text-neutral-300"}`}
              />
              <p className="text-xs text-neutral-500">
                {file ? file.name : t.ecrans.documents.selectionner}
              </p>
              {file && (
                <p className="text-[10px] text-neutral-400 mt-0.5">
                  {(file.size / 1024).toFixed(0)} KB
                </p>
              )}
            </div>
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              onChange={handleFileChange}
              disabled={uploading}
              className="hidden"
            />
          </label>

          {file && (
            <button
              onClick={handleUpload}
              disabled={uploading}
              className="w-full py-2 bg-brand-600 text-white rounded-lg text-xs font-medium hover:bg-brand-700 disabled:opacity-50 flex items-center justify-center gap-1.5 transition-colors"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t.ecrans.commun.envoi}
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  {t.ecrans.commun.envoyer}
                </>
              )}
            </button>
          )}

          {error && (
            <p className="text-[10px] text-error-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3 flex-shrink-0" />
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main Component: Recto/Verso Upload                                         */
/* -------------------------------------------------------------------------- */

export function VerificationUpload({
  category,
  label,
  onUploadSuccess,
}: VerificationUploadProps) {
  // Identifiants uniques : relient chaque libellé à son champ.
  const uid = useId();
  const { t } = useAppI18n();
  const mapping = CATEGORY_TO_BACKEND[category];
  const requiresExpiry = EXPIRING_CATEGORIES.has(category);
  // Date d'expiration partagée par le recto et le verso (même document).
  const [expiresAt, setExpiresAt] = useState("");
  // Bornes du sélecteur : uniquement une date future.
  const minDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  return (
    <div className="border rounded-xl p-4 bg-neutral-50">
      <div className="flex items-center gap-2 mb-4">
        <FileText className="w-4 h-4 text-brand-600" />
        <span className="font-medium text-neutral-700">{label}</span>
      </div>

      {/* WS-H — date d'expiration commune aux deux faces (permis, assurance,
          carte grise). Requise avant l'envoi. */}
      {requiresExpiry && (
        <div className="mb-4">
          <label
            htmlFor={`${uid}-expiration`}
            className="block text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1.5"
          >
            {t.ecrans.documents.dateExpiration}
          </label>
          <input
            id={`${uid}-expiration`}
            type="date"
            min={minDate}
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none"
          />
        </div>
      )}

      <div className="flex gap-3">
        <SideUpload
          sideLabel={t.ecrans.documents.recto}
          backendType={mapping.front}
          onUploadSuccess={onUploadSuccess}
          expiresAt={requiresExpiry ? expiresAt : undefined}
          requiresExpiry={requiresExpiry}
        />
        <div className="w-px bg-neutral-200 flex-shrink-0" />
        <SideUpload
          sideLabel={t.ecrans.documents.verso}
          backendType={mapping.back}
          onUploadSuccess={onUploadSuccess}
          expiresAt={requiresExpiry ? expiresAt : undefined}
          requiresExpiry={requiresExpiry}
        />
      </div>
    </div>
  );
}
