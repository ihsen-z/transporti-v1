import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { getFavorites, toggleFavorite } from "@/lib/services/favorites";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { SaveMessage } from "./transporterProfileTypes";

interface Options {
  userId: string | null;
  estClient: boolean;
  isOwner: boolean;
  t_i18n: AppTranslationKeys;
  setSaveMsg: Dispatch<SetStateAction<SaveMessage>>;
}

/** Favori d'un client pour ce transporteur : état lu puis basculé côté serveur. */
export function useTransporterFavorite({
  userId,
  estClient,
  isOwner,
  t_i18n,
  setSaveMsg,
}: Options) {
  const [estFavori, setEstFavori] = useState(false);
  const [favoriEnCours, setFavoriEnCours] = useState(false);

  useEffect(() => {
    if (!estClient || isOwner || !userId) return;
    let annule = false;
    void getFavorites()
      .then((liste) => {
        if (!annule)
          setEstFavori(liste.some((f) => String(f.transporter_id) === userId));
      })
      // Ne pas savoir si c'est un favori ne doit pas empecher de lire le
      // profil : le bouton reste dans son etat par defaut.
      .catch(() => {});
    return () => {
      annule = true;
    };
  }, [estClient, isOwner, userId]);

  const basculerFavori = async () => {
    if (!userId) return;
    setFavoriEnCours(true);
    try {
      const resultat = await toggleFavorite(Number(userId));
      // L'etat vient du SERVEUR, jamais d'une inversion locale.
      setEstFavori(resultat.is_favorite);
      setSaveMsg({
        type: "ok",
        text: resultat.is_favorite
          ? t_i18n.favorites.added
          : t_i18n.favorites.removed,
      });
    } catch {
      setSaveMsg({ type: "err", text: t_i18n.favorites.toggleError });
    } finally {
      setFavoriEnCours(false);
    }
  };

  return { estFavori, favoriEnCours, basculerFavori };
}
