"use client";

import { useSearchParams } from "next/navigation";
import PublierRetour from "./PublierRetour";
import ModifierRetour from "./ModifierRetour";

/**
 * Un seul écran, deux usages : publier, ou modifier avec `?edit=<id>`.
 *
 * La seule PRÉSENCE de `edit` choisit l'édition : un identifiant illisible
 * affiche « introuvable », jamais le formulaire de publication, qui créerait
 * un second trajet.
 */
export default function RetourNouveauPage() {
  const edit = useSearchParams().get("edit");
  return edit === null ? (
    <PublierRetour />
  ) : (
    <ModifierRetour key={edit} identifiant={edit} />
  );
}
