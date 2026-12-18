"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { ApiError, getApiErrorReason } from "@/lib/api/client";
import { deleteAccount } from "@/lib/services/account";
import { useAppI18n } from "@/lib/i18n/useAppI18n";
import { interpolate } from "@/lib/i18n/interpolate";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

/**
 * Suppression du compte depuis le site.
 *
 * Google Play exige un chemin hors de l'application, pour qui l'a déjà
 * désinstallée. Mêmes garde-fous que l'application : conséquences annoncées
 * avant la saisie, mot de passe redemandé, puis confirmation.
 */
export default function DeleteAccountCard() {
  const { t } = useAppI18n();
  const textes = t.ecrans.suppression;
  const { logout } = useAuth();
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState<string | undefined>();
  const [confirmation, setConfirmation] = useState(false);
  const [enCours, setEnCours] = useState(false);

  const demanderConfirmation = (e: FormEvent) => {
    e.preventDefault();
    if (!motDePasse) {
      setErreur(textes.motDePasseRequis);
      return;
    }
    setErreur(undefined);
    setConfirmation(true);
  };

  /** Le serveur donne un code : on affiche notre texte, dans la langue choisie. */
  const motif = (e: unknown): string => {
    if (!(e instanceof ApiError)) return textes.erreurReseau;
    if (e.body && "password" in e.body) return textes.motDePasseFaux;
    const refus: Record<string, string> = textes.refus;
    const modele = refus[String(e.body?.code ?? "")];
    if (modele)
      return interpolate(modele, { valeur: String(e.body?.valeur ?? "") });
    return getApiErrorReason(e) ?? textes.erreur;
  };

  const supprimer = async () => {
    setEnCours(true);
    try {
      await deleteAccount(motDePasse);
      logout();
      // Rechargement complet : plus rien du compte fermé ne reste en mémoire.
      window.location.assign("/");
    } catch (e) {
      setErreur(motif(e));
      setConfirmation(false);
      setEnCours(false);
    }
  };

  return (
    <section
      data-testid="suppression-compte"
      className="bg-surface rounded-card shadow-card p-6 flex flex-col gap-4"
    >
      <h2 className="text-[17px] font-extrabold tracking-heading text-ink-900">
        {textes.titre}
      </h2>
      <div className="flex items-start gap-2.5 rounded-tile bg-error-50 p-3 text-sm text-error-700">
        <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden />
        <p>
          <strong>{textes.definitif}</strong> {textes.consequences}
        </p>
      </div>
      <p className="text-sm text-ink-500">{textes.conserve}</p>

      <form onSubmit={demanderConfirmation} className="flex flex-col gap-4">
        <Input
          type="password"
          autoComplete="current-password"
          data-testid="suppression-mot-de-passe"
          label={textes.motDePasse}
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          error={erreur}
        />
        <Button
          type="submit"
          variant="danger"
          data-testid="suppression-demander"
          className="self-start"
        >
          {textes.bouton}
        </Button>
      </form>

      <ConfirmModal
        open={confirmation}
        title={textes.confirmerTitre}
        message={textes.confirmerMessage}
        confirmLabel={textes.bouton}
        loading={enCours}
        onConfirm={() => void supprimer()}
        onCancel={() => setConfirmation(false)}
      />
    </section>
  );
}
