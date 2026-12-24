# Design system Transporti — « Verre & Lumière »

Référence unique pour le site (`frontend/`) et l'application mobile (`mobile/`).
En vigueur depuis le 09/12/2026. Toute interface nouvelle s'y conforme ; tout
écart se corrige ici d'abord, dans le code ensuite.

## 1. L'idée en trois phrases

Une carte de verre posée sur un fond bleu traversé de lumière : c'est l'écran
d'accueil, la connexion, l'inscription. Dès qu'on travaille (missions, recherche,
compte), le verre laisse la place à des cartes blanches sur un fond gris très
clair, sous un bandeau bleu. Trois couleurs, trois rôles, jamais mélangés.

| Couleur | Rôle | Ce qu'elle ne fait jamais |
| --- | --- | --- |
| **Bleu** | L'identité, la structure, la sélection, l'information | — |
| **Orange** | L'action principale d'un écran, **une seule** | Un état, une alerte, un décor |
| **Vert** | La valeur : gain, remise, vérifié, réussi | Une action principale |

## 2. Où vivent les jetons

| | Web | Mobile |
| --- | --- | --- |
| Couleurs, rayons, typographie | `frontend/tailwind.config.ts` | `mobile/src/shared/theme/colors.ts`, `index.ts`, `typography.ts` |
| Variables et composants CSS | `frontend/app/globals.css` | `mobile/src/shared/theme/glass.ts`, `shadows.ts` |
| Composants de base | `frontend/components/ui/` | `mobile/src/shared/ui/` |

Les deux jeux de jetons sont tenus à l'identique par un test :
`mobile/src/shared/theme/pariteWeb.test.ts`. Il lit les fichiers du web et tombe
si une couleur, une durée ou un rayon commun diverge. **Changer un jeton, c'est
le changer des deux côtés dans le même commit.**

## 3. Couleurs

### Marque

| Jeton web | Jeton mobile | Valeur | Usage |
| --- | --- | --- | --- |
| `blue-700` | `brand[600]` | `#1E3A8A` | Bleu de marque : bouton courant, bandeau, lien fort |
| `blue-600` | `brand[500]` | `#2563B3` | Liens, accents, milieu du dégradé |
| `blue-800` | `brand[800]` | `#16307A` | Survol du bleu, départ du dégradé |
| `blue-900` | `brand[900]` | `#0E2058` | Fin du dégradé |
| `orange-500` | `cta[500]` | `#F97316` | **L'action unique de l'écran** |
| `orange-600` | `cta[600]` | `#EA6A0C` | Son survol, son état pressé |
| `on-bright` | `onBright` | `#1B1205` | L'encre posée sur l'orange et sur le vert |
| `green-500` | `green[500]` | `#2FAC55` | Valeur : gain, remise, vérifié |
| `green-300` | `green[300]` | `#8FF0B6` | Texte vert posé sur le bleu |

La mobile numérote `brand` un cran plus bas que le web (`brand[600]` = `blue-700`).
C'est historique ; le test de parité fait la correspondance.

### Neutres

| Web | Mobile | Valeur | Usage |
| --- | --- | --- | --- |
| `app` / `neutral-50` | `neutral[50]` | `#F6F8FC` | Fond des écrans de travail |
| `surface` | `neutral[0]` | `#FFFFFF` | Carte |
| `line` / `neutral-200` | `neutral[200]` | `#E6EBF3` | Filet, séparateur |
| `line-strong` | `borderStrong` | `#D5DBE6` | Contour d'un champ ou d'un bouton secondaire |
| `ink-300` / `neutral-400` | `neutral[400]` | `#9AA3B2` | Texte tertiaire, **en grand seulement** |
| `ink-500` / `neutral-500` | `neutral[500]` | `#6B7280` | Texte secondaire |
| `ink-900` / `neutral-900` | `neutral[900]` | `#111827` | Titres, prix |

### États

Rouge pour l'erreur et l'action destructrice, ambre pour l'attention (document à
renouveler, en attente), vert pour le succès, bleu pâle pour l'information. Un
état s'écrit toujours fond clair + encre foncée de la même teinte, jamais en
aplat vif. Sur mobile, les encres sûres sont dans `colors.text.*`.

### Règles de contraste (non négociables)

1. **Jamais de texte blanc sur l'orange ni sur le vert 500.** Le blanc y
   plafonne à 2,8:1. On écrit `text-on-bright` (web) ou `colors.onBright`
   (mobile) : 6:1 et plus. L'orange lui-même ne se fonce pas.
2. Tout texte courant atteint 4,5:1 ; tout texte de 18 px et plus, 3:1.
3. Sur le dégradé bleu, le texte secondaire est `on-blue-200` / `text.onBlue`,
   pas un gris.
4. La couleur ne porte jamais seule une information : un statut a un libellé.

`mobile/src/shared/theme/colors.test.ts` vérifie ces ratios par calcul.

## 4. Typographie

**Inter** pour le latin, **Cairo** pour l'arabe. Rien d'autre.

| Rôle | Taille | Graisse |
| --- | --- | --- |
| Chiffre héro (revenus, total) | 34 | 800 |
| Titre d'écran immersif | 28 | 800 |
| Prix d'une carte | 23 | 800 |
| Titre de bandeau | 20 | 700 |
| Titre de carte, nom | 17 | 700 |
| Libellé du bouton d'action | 16,5 | 700 |
| Corps de texte, champ | 15 | 400 / 500 |
| Libellé de bouton secondaire | 14 | 600 |
| Libellé de champ | 12,5 | 600 |
| Métadonnée, tag | 11,5 | 600 |

Plancher : 11 px, réservé à la navigation basse. Les montants, codes et dates
sont en chiffres tabulaires. En arabe : pas de resserrement des lettres, et un
interligne plus généreux.

## 5. Formes et espace

| Élément | Rayon | | Élément | Rayon |
| --- | --- | --- | --- | --- |
| Tag, badge carré | 8 | | Carte blanche | 22 |
| Pastille d'icône | 13 | | Carte de verre | 26 |
| Champ | 14 | | Feuille remontante | 30 |
| Bouton d'action, tuile | 16 | | Bas du bandeau bleu | 34 |

Hauteurs : bouton d'action **56**, champ **52**, toute cible tactile **44 au
minimum** (un petit bouton garde 44 px de zone tactile). Marge d'écran : 20.
Écart entre blocs : 16 en écran de travail, 24 en écran immersif.

Le verre ne vit que sur le bleu. Sur fond clair : carte blanche opaque à ombre
douce. Pas de dégradé sur une carte.

## 6. Composants

| Besoin | Web | Mobile |
| --- | --- | --- |
| Action unique | `<Button variant="cta">` ou `.cta` | `<Button variant="cta">` |
| Action courante | `variant="primary"` (bleu) | `variant="primary"` |
| Action secondaire | `variant="outline"` / `ghost` | `variant="ghost"` |
| Sur le dégradé | `variant="on-blue"`, `.glass` | `<GlassCard>`, bouton `ghost` |
| Carte | `.card` | `<Card>` |
| Statut | `<StatusBadge>` | `<Badge>` |
| Chargement | `.skeleton` | `<Skeleton>` |
| Écran vide | — | `<EmptyState>` |
| Fil de messages | — | `<ChatView>` : feuille blanche sur le bandeau, liste `inverted`, message système en pastille grise |
| Onglets de filtre | — | `<Pill>` posés DANS `<AppHeader>` : le bandeau bleu grandit avec eux |
| Barre d'état | — | `<AppScreen>` garde une bande du bandeau derrière l'heure : elle reste lisible quand le contenu défile |
| Panneau plein écran | — | `<PanelScreen>` (liste) ou `<FormModalPanel>` (formulaire, posé dans une carte). Jamais un `Modal` écrit à la main |
| Choix d'un jour | — | `nextDays()` : « Aujourd'hui · mer. 09/12 », jamais une date nue |
| Clavier (écran) | — | `<AvoidKeyboard>`, déjà dans `<AppScreen>` et `<ImmersiveScreen>`. Jamais `KeyboardAvoidingView` nu : sous Android 15+ il ne fait rien |
| Clavier (feuille) | — | `useSheetInset(marge)` sur le style de la feuille : elle remonte au-dessus du clavier |

Une action faite sur une carte qui quitte aussitôt la liste (accepter, refuser,
livrer) se confirme par un message bref (`showToast`).

**Un seul bouton orange par écran.** S'il y en a déjà un, le reste passe en
bleu, en contour ou en texte.

**Icônes : au trait, jamais d'emoji.** `lucide-react` sur le web, `<Icon>` sur
mobile. Une icône seule dans un bouton porte un `aria-label` /
`accessibilityLabel`. Une icône décorative porte `aria-hidden`.

## 7. Mouvement

Le mouvement explique : d'où vient un élément, ce qui vient de changer. Il ne
décore pas.

| Jeton web | Jeton mobile | Valeur | Pour |
| --- | --- | --- | --- |
| `--dur-press` | `motion.press` | 120 ms | Appui, survol |
| `--dur-exit` | `motion.exit` | 140 ms | Toute sortie |
| `--dur-focus` | `motion.focus` | 150 ms | Focus, voile, menu |
| `--dur-enter` | `motion.listItem` | 180 ms | Entrée d'une carte, d'une page |
| `--dur-sheet` | `motion.sheet` | 260 ms | Fenêtre, tiroir, feuille |
| `--stagger` | `motion.listStagger` | 40 ms | Décalage entre deux cartes |
| `--dur-trajet` | `motion.trajet` | 600 ms | Le camion avance sur la carte de suivi |

Courbes : `cubic-bezier(0.16, 1, 0.3, 1)` pour une entrée,
`cubic-bezier(0.32, 0.72, 0, 1)` pour une feuille.

| Situation | Web | Mobile |
| --- | --- | --- |
| Changement de page | `.page-enter` (posé par `app/(app)/template.tsx`) | transition native du routeur |
| Liste de cartes | `.stagger` sur le conteneur | `<Entree index={i}>` autour de la carte |
| Fenêtre modale | `animate-overlay-in` + `animate-dialog-in` | `<PanelScreen>` |
| Tiroir latéral | `animate-slide-in-r` | — |
| Menu déroulant | `animate-menu-in` | — |
| Confirmation | `animate-pop` | — |
| Jauge | `animate-progress-fill` | — |
| Position du transporteur | `<RouteProgress>` + `.trajet-glisse` | `<RouteProgress>` : le camion glisse une fois vers sa nouvelle place, à chaque nouvelle position ; jamais en boucle |

Règles :

1. On anime `transform` et `opacity`, jamais `width`, `height` ou une ombre.
2. Une cascade s'arrête à la sixième carte : une liste longue ne fait pas attendre.
3. Aucune boucle infinie hors indicateur de chargement. Pas de flottement, pas
   de halo pulsé, pas de rebond.
4. Un déplacement horizontal se multiplie par `var(--sens)` : il s'inverse seul
   en arabe.
5. « Moins d'animations » coupe tout : `prefers-reduced-motion` sur le web,
   `useReducedMotion()` sur mobile.
6. Sur le web, `tailwindcss-animate` n'est **pas** installé : `animate-in`,
   `slide-in-from-*`, `zoom-in-*` ne font rien.

### Scène illustrée (accueil du site)

Une seule exception aux durées ci-dessus : la scène des trois métiers, dans le
héros de l'accueil (`frontend/components/landing/scene/`). Elle raconte un
trajet — un camion charge, roule, puis livre contre le code — et un camion ne
traverse pas l'écran en 260 ms.

| Jeton web | Valeur | Pour |
| --- | --- | --- |
| `--dur-scene-charge` | 420 ms | Un objet glisse dans la caisse |
| `--dur-scene-trajet` | 1 800 ms | Le camion va du départ à l'arrivée |
| `--ease-trajet` | `cubic-bezier(0.45, 0, 0.2, 1)` | Départ et arrêt en douceur |

Un seul dessin, deux cadrages : à partir de 1024 px la scène prend toute la
largeur du héros et montre le trajet entier, du départ à l'arrivée ; en dessous,
la « caméra » suit le camion pour qu'il reste lisible. Sous le héros, trois
cartes (une par métier) savent rejouer la scène : leur bouton y remonte, y pose
le focus, puis la lance.

Elle obéit à toutes les autres règles : `transform` et `opacity` seulement ;
jouée **une fois** (à l'ouverture, au changement de métier, sur « Rejouer »),
jamais en boucle ; avec « moins d'animations », la livraison s'affiche
directement ; en arabe le dessin est retourné. Ces trois jetons n'existent que
sur le web et ne servent à aucune autre animation.

## 8. Arabe (droite à gauche)

- Marges et alignements en propriétés logiques : `ms-`, `me-`, `ps-`, `pe-`,
  `start-`, `end-`, `text-start`.
- Une flèche ou un chevron de direction se retourne (`rtl:-scale-x-100`).
- Chiffres, montants, numéros de téléphone et codes restent de gauche à droite.
- Un contenu qui n'existe qu'en français (pages légales) garde `dir="ltr"`.

Sur mobile, trois règles vérifiées sur émulateur :

- **Noms de villes** : toujours passer par `nomVille(code)` ou `libelleTrajet(depart, arrivee)` (`mobile/src/features/trips/data/governorates.ts`). Le serveur ne renvoie que des codes latins ; affichés tels quels, ils donnent des phrases à moitié latines. `<RouteRow>` le fait déjà.
- **Flèche de trajet** : `←` dès qu'un des deux noms est en lettres arabes, `→` sinon (deux adresses latines se lisent de gauche à droite, même dans un écran arabe). `libelleTrajet` s'en charge.
- **Interlettrage** : jamais sur de l'arabe. `<Txt>` le remet à zéro ; un interlettrage négatif faussait la mesure d'Android et coupait en deux lignes tout bouton de deux mots.
- **Montant signé** : `formatSignedAmount(valeur, '+' | '−')`. Écrit à la main, le signe passait après le nombre (« 157,41+ »).
- **Devise et unités** : `t('common.currency')`, `t('common.km')`. Pas de « TND » ni de « km » en dur.
- **Énumération** : `joindreListe([...])` (`mobile/src/shared/format/liste.ts`) pose la virgule arabe « ، ». Pas d'espace avant « : », « ؟ » ou « ! » en arabe.
- **Alignement du texte** : `<Txt>` aligne sur le côté de début même un texte en lettres latines. Piège : en droite-à-gauche, React Native échange déjà `left` et `right`. Le côté de début s'écrit donc `textAlign: 'left'` ; écrire `right` colle tout à gauche.

- **Phrase mixte** : `ancrerSensLecture(texte)` quand une phrase arabe peut commencer par un nom latin (« Leila يعرض… »), `isolerFragment(nom)` pour un nom latin au milieu de valeurs chiffrées (`mobile/src/shared/format/sensLecture.ts`). Sans eux, Android pose la ligne à l'envers.
- **Libellé court sur une ligne** : `numberOfLines={1}` sur les pastilles, badges et liens d'action. Mesuré au pixel près, un libellé de deux mots perdait le second.

### Textes écrits par le serveur

Le serveur rédige en français. Pour qu'ils se traduisent, il joint à chaque texte une clé stable et ses valeurs ; l'application écrit la phrase.

| Texte | Ce que le serveur envoie | Où il se traduit |
| --- | --- | --- |
| Message automatique du fil | `system_code` + `system_params` (`send_system_message(..., code=, params=)`) | `texteDuMessage` · clés `system_messages.*` |
| Notification | `metadata.i18n` + valeurs (`amount`, `name`, `from`, `to`, `note`) | `texteNotification` · clés `notif_texts.*` |

Règles : le texte français reste le repli (ancien message, code inconnu, site web). Un nouveau message ou une nouvelle notification reçoit sa clé ET ses deux traductions dans la même modification. Jamais de sigle interne ni de montant brut dans le repli : `messaging/system_messages.py` fournit `montant_lisible` et `libelle_paiement`.

Limite connue : les notifications poussées (bandeau du téléphone) et les courriels partent encore en français. Les notifications du canal classique, fermé, n'ont pas de clé.

## 9. Ce qu'on ne fait pas

- Un emoji à la place d'une icône.
- Du texte blanc sur l'orange ou sur le vert.
- Deux boutons orange sur le même écran.
- Du verre sur un fond clair ; un dégradé sur une carte.
- Une animation qui tourne sans fin pour faire joli.
- Une couleur écrite en dur dans un composant quand un jeton existe.
- Une cible tactile de moins de 44 px.
- Du jargon interne à l'écran : « COD », « ≤ », « mission(s) ».

## 10. Avant de livrer un écran

- [ ] Une seule action orange, et son texte est en `on-bright`.
- [ ] Contraste du texte : 4,5:1 (3:1 à partir de 18 px).
- [ ] Toutes les cibles tactiles font 44 px.
- [ ] Icônes au trait ; les boutons-icônes ont un libellé accessible.
- [ ] Vu à 375 px de large, sans défilement horizontal.
- [ ] Vu en arabe.
- [ ] Chargement, vide et erreur ont chacun leur état.
- [ ] Le focus clavier est visible (web).
- [ ] Les animations respectent « moins d'animations ».
- [ ] `tsc`, lint et tests passent ; le test de parité aussi.
