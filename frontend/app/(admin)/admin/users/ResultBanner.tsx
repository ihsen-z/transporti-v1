"use client";

import { useState } from "react";
import { CheckCircle, X, Copy } from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Result Toast (temp password display)                                       */
/* -------------------------------------------------------------------------- */

export function ResultBanner({
  message,
  tempPassword,
  onClose,
}: {
  message: string;
  tempPassword?: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="bg-green-50 rounded-tile p-4 flex items-start gap-3">
      <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="text-sm font-medium text-green-800">{message}</p>
        {tempPassword && (
          <div className="mt-2 flex items-center gap-2">
            <code className="px-3 py-1.5 bg-green-100 rounded-lg text-sm font-mono font-bold text-green-900 select-all">
              {tempPassword}
            </code>
            <button
              onClick={() => {
                navigator.clipboard.writeText(tempPassword);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="p-1.5 hover:bg-green-100 rounded-lg transition-colors"
              title="Copier"
            >
              <Copy className="w-4 h-4 text-green-600" />
            </button>
            {copied && (
              <span className="text-xs text-green-600 font-medium">
                Copié !
              </span>
            )}
          </div>
        )}
      </div>
      <button
        onClick={onClose}
        className="p-1 hover:bg-green-100 rounded transition-colors"
      >
        <X className="w-4 h-4 text-green-500" />
      </button>
    </div>
  );
}
