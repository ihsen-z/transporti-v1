/* ==========================================================================
   LIGNE VIVE — PALETTE (source unique des couleurs du site web)
   ==========================================================================

   Idée : le produit vend un trajet qui existe déjà. L'interface le montre
   comme un trait continu, d'un anneau (départ) à un point plein (arrivée).

   Rôle des couleurs :
     - le VERT plein porte l'action principale, toujours avec un texte foncé ;
       en trait il dessine le trajet, en teinte il annonce une bonne nouvelle ;
     - le BLEU porte la marque, les liens, la sélection, l'info et le focus ;
     - le prix s'écrit en ENCRE, seule l'économie est verte ;
     - l'ORANGE et le ROUGE ne servent qu'aux états (attention, erreur).

   Les ratios notés en commentaire sont des contrastes WCAG mesurés par
   calcul (luminance relative), pas estimés à l'œil.

   NOTE DE MIGRATION — le code existant utilise près de 4 000 classes écrites
   avec les échelles `blue`, `green`, `orange`, `neutral` et leurs alias.
   Plutôt que réécrire chaque page, ces échelles gardent leur NOM et leurs
   CRANS, et seules leurs VALEURS changent. Un cran garde donc son rôle :
   `blue-700` reste « la couleur de marque », `blue-800` son survol.
   ========================================================================== */

/** Une échelle de dix crans, de la teinte la plus claire à la plus foncée. */
export type Ramp = Readonly<
  Record<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900, string>
>;

/* Bleu de marque. 700 est le bleu du logo : blanc dessus = 5,98:1.
   800 sert au survol (7,54:1), 600 aux liens sur blanc (4,98:1). */
export const BLUE: Ramp = {
  50: "#EAF1FA", // fond d'un bandeau d'information
  100: "#D6E4F6", // texte clair posé sur un fond sombre
  200: "#B4CDED", // texte secondaire sur fond sombre (9,35:1 sur l'encre)
  300: "#8AB0E2",
  400: "#5E90D3",
  500: "#4A82CC",
  600: "#3670BE",
  700: "#2563B3", // MARQUE — bleu du logo
  800: "#1F5499",
  900: "#14263F", // rejoint l'encre
};

/* Vert. 500 est le vert d'action et de trajet ; 700 est le vert « gain »,
   le seul assez foncé pour s'écrire en petit sur blanc (6,69:1). */
export const GREEN: Ramp = {
  50: "#E8F5EC", // surface teintée : bonne nouvelle, gain
  100: "#CFEBD8",
  200: "#A6D9B6",
  300: "#7BDD9B", // vert lisible sur fond sombre (9,18:1 sur l'encre)
  400: "#45AD66",
  500: "#289E4C", // ACTION et TRAJET — vert du logo densifié
  600: "#1B7F3B", // blanc dessus = 5,07:1
  700: "#136A35", // GAIN — en texte : 6,69:1 sur blanc, 5,96:1 sur la teinte
  800: "#0F5229",
  900: "#0A3A1D",
};

/* Orange : l'ATTENTION (document à renouveler, offre basse, en attente).
   Ce n'est plus la couleur de l'action. 500 porte du texte blanc (4,88:1). */
export const ORANGE: Ramp = {
  50: "#FFF8EB",
  100: "#FFF3DD", // fond d'une alerte
  200: "#FCE3B4",
  300: "#F5C97A",
  400: "#E0A23A",
  500: "#A85F00",
  600: "#935200", // en texte sur la teinte 50 : 6,0:1
  700: "#7F4500",
  800: "#693900",
  900: "#522C00",
};

/* Rouge : l'ERREUR et l'action destructrice, jamais décoratif. */
export const RED: Ramp = {
  50: "#FDECEA", // fond d'un message d'erreur
  100: "#FBD9D5",
  200: "#F6B5AE",
  300: "#EE8A80",
  400: "#E05A4E",
  500: "#CC3A30", // blanc dessus = 4,98:1
  600: "#B3261E", // en texte : 6,54:1 sur blanc, 5,72:1 sur la teinte
  700: "#951D17",
  800: "#771712",
  900: "#5C120E",
};

/* Neutres, légèrement bleutés pour s'accorder au bleu de marque.
   400 est la bordure d'un champ (3,67:1 : assez pour une limite de
   composant, pas pour du texte courant). 500 est le texte secondaire. */
export const NEUTRAL: Ramp = {
  50: "#F5F8FA", // fond des pages
  100: "#EDF1F5",
  200: "#E1E7ED", // filet décoratif
  300: "#C9D2DC",
  400: "#77879A", // bordure de champ, texte tertiaire en grand seulement
  500: "#4B5C72", // texte secondaire — 6,83:1 sur blanc
  600: "#3C4C61",
  700: "#2B3B52",
  800: "#1E3049",
  900: "#14263F", // ENCRE — 15,2:1 sur blanc
};

/** Rôles sémantiques du thème de jour. À préférer dans tout code neuf. */
export const JOUR = {
  fond: NEUTRAL[50],
  surface: "#FFFFFF",
  surfaceTeintee: GREEN[50],
  encre: NEUTRAL[900],
  encreSecondaire: NEUTRAL[500],
  bordureChamp: NEUTRAL[400],
  filet: NEUTRAL[200],
  marque: BLUE[700],
  action: GREEN[500],
  actionSurvol: "#24954A",
  actionPresse: "#229047",
  surAction: "#03170A", // texte posé sur le vert d'action — 5,38:1
  ligne: "#24954A", // le trait du trajet — 3,84:1 sur blanc
  gain: GREEN[700],
  alerte: "#8A4B00", // 6,19:1 sur la teinte orange 100
  erreur: RED[600],
  focus: BLUE[700],
} as const;

/** Thème de nuit : sert aux écrans immersifs (connexion, inscription) et à
    la console d'administration en mode sombre. */
export const NUIT = {
  fond: "#0F1B2B",
  surface: "#17273B",
  surfaceTeintee: "#15362F",
  encre: "#EDF2F7", // 13,4:1 sur la surface
  encreSecondaire: "#A7B6C6", // 7,3:1 sur la surface
  bordureChamp: "#7388A0",
  filet: "#2A3D54",
  marque: "#7DB0F2",
  action: "#3DBB63", // 7,0:1 sur le fond de nuit
  actionSurvol: "#4CC872",
  actionPresse: "#35AB59",
  surAction: "#03170A",
  ligne: "#4CC872",
  gain: "#7BDD9B",
  alerte: "#F3B95F",
  erreur: "#FF8E82",
  focus: "#A9CBFA",
} as const;
