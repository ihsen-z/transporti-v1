"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { DEROULE, type CleMetier, type Phase } from "./metiers";

/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — DÉROULÉ                                         */
/*                                                                            */
/*  La scène se joue UNE fois : quand elle arrive à l'écran, puis à chaque    */
/*  changement de métier ou appui sur « Rejouer ». Jamais en boucle (charte,  */
/*  §7 : « aucune boucle infinie hors indicateur de chargement »).            */
/* -------------------------------------------------------------------------- */

const REQUETE_MOUVEMENT = "(prefers-reduced-motion: reduce)";

function abonner(prevenir: () => void): () => void {
  const requete = window.matchMedia(REQUETE_MOUVEMENT);
  requete.addEventListener("change", prevenir);
  return () => requete.removeEventListener("change", prevenir);
}

/**
 * Vrai si la personne a demandé « moins d'animations » à son appareil.
 * Le serveur répond toujours faux : il ne connaît pas ce réglage, et la page
 * doit s'afficher de la même façon avant et après l'hydratation.
 */
function useMoinsDAnimations(): boolean {
  return useSyncExternalStore(
    abonner,
    () => window.matchMedia(REQUETE_MOUVEMENT).matches,
    () => false,
  );
}

/**
 * Vrai dès que la moitié de l'élément est visible, et pour de bon ensuite.
 * Sur téléphone la scène est plus bas que le premier écran : sans cela elle
 * se jouerait avant qu'on y arrive.
 */
function useDejaVu(cadre: RefObject<HTMLElement>): boolean {
  const [vu, setVu] = useState(false);

  useEffect(() => {
    const element = cadre.current;
    if (!element || vu) return;
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (entree.isIntersecting) setVu(true);
      },
      { threshold: 0.5 },
    );
    observateur.observe(element);
    return () => observateur.disconnect();
  }, [cadre, vu]);

  return vu;
}

export interface SceneMetiers {
  /** À poser sur le bloc de la scène : sert à savoir quand il est à l'écran */
  cadre: RefObject<HTMLElement>;
  metier: CleMetier;
  phase: Phase;
  /** Vrai le temps de remettre la scène au départ : on coupe les transitions */
  saut: boolean;
  jouer: (cle: CleMetier) => void;
  /** Remonte jusqu'à la scène, puis joue ce métier (cartes plus bas) */
  montrer: (cle: CleMetier) => void;
}

export function useSceneMetiers(premier: CleMetier): SceneMetiers {
  const calme = useMoinsDAnimations();
  const cadre = useRef<HTMLElement>(null);
  const vu = useDejaVu(cadre);
  const [metier, setMetier] = useState<CleMetier>(premier);
  const [phase, setPhase] = useState<Phase>(0);
  const [saut, setSaut] = useState(false);
  const minuteurs = useRef<number[]>([]);
  // Le métier affiché, lisible sans relancer l'effet de première lecture.
  const courant = useRef<CleMetier>(premier);

  const arreter = useCallback(() => {
    minuteurs.current.forEach((id) => window.clearTimeout(id));
    minuteurs.current = [];
  }, []);

  const jouer = useCallback(
    (cle: CleMetier) => {
      arreter();
      courant.current = cle;
      setMetier(cle);
      setSaut(true);

      // « Moins d'animations » : on montre directement la livraison faite.
      if (calme) {
        setPhase(3);
        return;
      }

      setPhase(0);
      const puis = (ms: number, action: () => void) => {
        minuteurs.current.push(window.setTimeout(action, ms));
      };
      // Une image plus tard, les transitions reprennent et la scène démarre.
      puis(60, () => setSaut(false));
      puis(DEROULE.chargement, () => setPhase(1));
      puis(DEROULE.depart, () => setPhase(2));
      puis(DEROULE.livraison, () => setPhase(3));
    },
    [arreter, calme],
  );

  // Depuis une carte plus bas dans la page : on remonte à la scène, on y
  // pose le focus (clavier, lecteur d'écran), puis on joue une fois arrivé.
  const montrer = useCallback(
    (cle: CleMetier) => {
      const bloc = cadre.current;
      bloc?.scrollIntoView({ block: "center" });
      bloc?.focus({ preventScroll: true });
      if (calme) {
        jouer(cle);
        return;
      }
      // Le métier s'affiche tout de suite, au départ ; la scène démarre
      // quand le défilement de la page est terminé.
      arreter();
      courant.current = cle;
      setMetier(cle);
      setSaut(true);
      setPhase(0);
      minuteurs.current.push(
        window.setTimeout(() => jouer(cle), DEROULE.apresDefilement),
      );
    },
    [arreter, calme, jouer],
  );

  // Première lecture quand la scène arrive à l'écran (et nouvelle lecture du
  // métier affiché si le réglage « moins d'animations » change). Les
  // minuteurs sont nettoyés si la personne quitte l'accueil avant la fin.
  useEffect(() => {
    if (!vu) return;
    jouer(courant.current);
    return arreter;
  }, [vu, jouer, arreter]);

  return { cadre, metier, phase, saut, jouer, montrer };
}
