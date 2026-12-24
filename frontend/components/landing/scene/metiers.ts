/* -------------------------------------------------------------------------- */
/*  Scène des trois métiers — DONNÉES                                         */
/*                                                                            */
/*  La scène de l'accueil raconte le service en trois temps : un camion       */
/*  charge, roule, puis livre contre le code à quatre chiffres. Seul le       */
/*  chargement change d'un métier à l'autre.                                  */
/*                                                                            */
/*  Ce fichier ne contient que des dessins et des distances : aucun texte     */
/*  affiché. Les libellés vivent dans le dictionnaire (`landing.scene`).      */
/* -------------------------------------------------------------------------- */

export type CleMetier = "goods" | "parcels" | "moving";

/** 0 : en attente au départ · 1 : chargement · 2 : en route · 3 : livré */
export type Phase = 0 | 1 | 2 | 3;

export interface Metier {
  cle: CleMetier;
  /** Gouvernorats, écrits comme le serveur les connaît (traduits à l'affichage) */
  depart: string;
  arrivee: string;
  km: number;
  /** Bâtiment de départ et d'arrivée : un tracé SVG de 90 × 90 */
  origine: string;
  destination: string;
  /** Ce qu'on charge : un tracé SVG par objet, dans le repère de la caisse */
  objets: readonly string[];
}

/* Le monde mesure 1200 unités de long. Le camion (206 de long) part de
   `depart` et s'arrête à `arrivee` ; les objets attendent à `attente` et sont
   posés à `livre`. */
export const MONDE = {
  attente: 130,
  depart: 300,
  arrivee: 694,
  livre: 915,
  largeur: 1200,
} as const;

/* On ne montre que 500 unités à la fois : la « caméra » cadre le départ, puis
   suit le camion jusqu'à l'arrivée. Le camion reste ainsi assez grand pour
   être lu sur un téléphone. */
export const CADRE = {
  largeur: 500,
  haut: 140,
  hauteur: 150,
  auDepart: 20,
  aLArrivee: 680,
} as const;

/* Déroulé, en millisecondes depuis le lancement. Ces instants laissent finir
   chaque mouvement avant le suivant : voir les durées `--dur-scene-*` dans
   globals.css (chargement 420 ms + 80 ms par objet, trajet 1 800 ms). */
export const DEROULE = {
  chargement: 420,
  depart: 1500,
  livraison: 3400,
  ecartObjets: 80,
  // Temps laissé au défilement de la page avant de lancer la scène.
  apresDefilement: 500,
} as const;

/* Deux cadrages du même dessin : « serré » suit le camion (téléphone,
   colonne étroite) ; « large » montre tout le trajet d'un coup, du départ à
   l'arrivée (grand écran). */
export type Cadrage = "serre" | "large";

/** Les quatre chiffres montrés à la livraison : un exemple, pas un vrai code. */
export const CODE_EXEMPLE = ["4", "8", "2", "1"] as const;

const ENTREPOT = "M5 90V38L45 18L85 38V90Z M22 90V54H68V90 M22 64H68 M22 74H68";
const BOUTIQUE =
  "M8 90V44H82V90Z M4 44L12 24H78L86 44Z M26 44V24 M45 44V24 M64 44V24 M38 90V62H54V90 M16 56H30V72H16Z M62 56H74V72H62Z";
const MAISON =
  "M10 90V46L45 16L80 46V90Z M36 90V62H54V90 M60 56H72V68H60Z M18 56H30V68H18Z";

/** Une palette filmée, posée à l'abscisse `x` de la caisse. */
function palette(x: number): string {
  return `M${x} 84h38v-5h-38z M${x + 3} 79v-34h32v34z M${x + 3} 62h32 M${x + 19} 45v34`;
}

/** Un colis carré de côté `c`, avec son ruban et son étiquette. */
function colis(x: number, y: number, c: number): string {
  return `M${x} ${y}h${c}v${c}h-${c}z M${x + c / 2} ${y}v${c} M${x + c * 0.58} ${y + c * 0.7}h${c * 0.28}`;
}

const CANAPE =
  "M8 84V60a6 6 0 0 1 12 0v10h34V60a6 6 0 0 1 12 0V84Z M20 60V50a6 6 0 0 1 6-6h22a6 6 0 0 1 6 6v10";
const FRIGO =
  "M74 84V26a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4V84Z M74 46H100 M79 30V40 M79 52V64";
const CARTON_BAS = "M106 84V56H132V84Z M106 64H132 M119 56V64";
const CARTON_HAUT = "M110 56V36H130V56Z M110 42H130";
const LAMPE = "M141 84V50 M135 84H147 M134 50L138 36H144L148 50Z";

export const METIERS: readonly Metier[] = [
  {
    cle: "goods",
    depart: "Sfax",
    arrivee: "Tunis",
    km: 270,
    origine: ENTREPOT,
    destination: BOUTIQUE,
    objets: [palette(8), palette(56), palette(104)],
  },
  {
    cle: "parcels",
    depart: "Sousse",
    arrivee: "Tunis",
    km: 140,
    origine: BOUTIQUE,
    destination: MAISON,
    objets: [
      colis(8, 54, 30),
      colis(42, 60, 24),
      colis(70, 48, 36),
      colis(110, 58, 26),
      colis(12, 32, 22),
    ],
  },
  {
    cle: "moving",
    depart: "Tunis",
    arrivee: "Bizerte",
    km: 65,
    origine: MAISON,
    destination: MAISON,
    objets: [CANAPE, FRIGO, CARTON_BAS, CARTON_HAUT, LAMPE],
  },
];
