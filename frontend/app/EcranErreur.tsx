import { AlertTriangle, RotateCcw } from "lucide-react";

interface EcranErreurProps {
  titre: string;
  description: string;
  libelleReessayer: string;
  libelleAccueil: string;
  /** Libellé placé devant l'identifiant de l'erreur (« Réf: »). */
  libelleReference: string;
  /** Identifiant fourni par Next.js, à citer au support. */
  reference?: string;
  onReessayer: () => void;
}

/**
 * Écran d'erreur plein écran, partagé par `error.tsx` et `global-error.tsx`.
 *
 * Il ne lit aucun contexte : `global-error.tsx` remplace le layout racine et
 * n'a donc ni dictionnaire ni session. Les textes arrivent en propriétés.
 * Même mise en page que la page 404 (`not-found.tsx`), pour la charte.
 */
export default function EcranErreur({
  titre,
  description,
  libelleReessayer,
  libelleAccueil,
  libelleReference,
  reference,
  onReessayer,
}: EcranErreurProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-app px-6">
      <div className="max-w-md text-center" role="alert">
        <div className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-full bg-error-50">
          <AlertTriangle
            className="h-8 w-8 text-error-600"
            strokeWidth={2}
            aria-hidden
          />
        </div>

        <h1 className="mb-3 text-[21px] font-extrabold tracking-heading text-ink-900">
          {titre}
        </h1>
        <p className="mb-8 text-[15px] leading-[1.55] text-ink-500">
          {description}
        </p>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onReessayer}
            className="btn-base min-h-[48px] rounded-cta bg-blue-700 px-5 text-[15px] text-white shadow-blue transition-colors duration-120 hover:bg-blue-800 active:translate-y-px"
          >
            <RotateCcw className="h-5 w-5" strokeWidth={2} aria-hidden />
            {libelleReessayer}
          </button>
          {/* Lien classique et non <Link> : après une erreur, mieux vaut
              recharger la page d'accueil en entier que réutiliser un état
              du navigateur peut-être abîmé. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/"
            className="btn-base min-h-[48px] rounded-cta border border-line-strong bg-surface px-5 text-[15px] text-ink-900 transition-colors duration-120 hover:border-blue-700 hover:bg-app active:translate-y-px"
          >
            {libelleAccueil}
          </a>
        </div>

        {reference && (
          <p className="mt-8 text-[12.5px] text-ink-300">
            {libelleReference} <span dir="ltr">{reference}</span>
          </p>
        )}
      </div>
    </div>
  );
}
