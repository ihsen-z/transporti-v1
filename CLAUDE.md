# Transporti — règles de travail pour Claude

Claude lit ce fichier au démarrage et l'utilise comme source de vérité.

Réécrit le 25/12/2026 : l'ancienne version venait d'un autre projet (Supabase,
serveur MCP) et ne décrivait pas celui-ci. Les règles de méthode sont
inchangées ; seules les parties sans objet ont été retirées et le contexte du
projet ajouté.

## 0. Le projet en dix lignes

Place de marché du trajet retour à vide en Tunisie. Trois bases de code :

| Dossier | Rôle | Pile |
| --- | --- | --- |
| `backend/` | API et règles métier | Django 5.2, Django REST Framework, JWT (simplejwt), PostgreSQL |
| `mobile/` | Application des clients et des transporteurs : le produit | Expo SDK 54, React Native, TypeScript, expo-router, TanStack Query |
| `frontend/` | Site public, espace connecté réduit, administration | Next.js 14 (App Router), TypeScript, Tailwind |

Ni Supabase, ni Celery, ni Channels, ni serveur MCP. Paiement en espèces ;
le paiement en ligne et le canal « classique » existent dans le code mais sont
fermés. Deux langues partout : français et arabe (RTL).

Documents de référence : `docs/ROADMAP.md` (quoi faire, dans quel ordre),
`docs/DESIGN_SYSTEM.md` (charte « Verre & Lumière »),
`docs/PLAN_LANCEMENT_PILOTE.md` (hébergement et lancement).

## 1. Toujours vérifier la documentation avec Context7 d'abord

Avant d'écrire ou de modifier du code qui touche une bibliothèque externe du
projet — Django, Django REST Framework, simplejwt, Next.js App Router, Expo et
ses modules, TanStack Query, Playwright, Vitest ou toute autre — consulter
Context7 pour la documentation à jour de la version utilisée.

À faire même quand le schéma paraît familier : les API changent, et ce projet
ne doit jamais employer un schéma déprécié. Si Context7 est indisponible, le
dire explicitement avant de continuer, au lieu de se rabattre sur la mémoire
sans le signaler.

## 2. Le graphe avant la lecture (discipline de jetons)

Avant de lire UN fichier existant, consulter le graphe Graphify. Lire un
fichier source entier quand le graphe pouvait répondre est une faute.

Ordre des opérations pour tout besoin de « comprendre le code existant » :

1. S'assurer que le graphe est à jour. Si des fichiers ont changé depuis la
   dernière construction, lancer `graphify update .` (sans coût d'API). Un
   graphe périmé est pire que pas de graphe.
2. Localiser par le graphe, pas par Read :
   - concept, « où est X », « qu'est-ce qui relie X » :
     `graphify query "<question>"`
   - symbole précis : `graphify explain "<NomDuSymbole>"`
   - comment A atteint B : `graphify path "<A>" "<B>"`
   Ces commandes renvoient des nœuds avec `source_location` (fichier:ligne).
   Sous Windows, préfixer par `PYTHONUTF8=1`.
3. Lire SEULEMENT les lignes citées (Read avec offset et limit).
4. Repli, permis seulement si l'étape 2 ne donne rien d'utile : écrire
   « graph miss: <requête> », puis Grep ou Read. Ne jamais sauter le graphe en
   silence.

Règles dures :
- Pas de lecture de fichier entier sans requête au graphe dans la même tâche.
  Les fichiers que l'on crée sont exemptés.
- Préférer `explain` et `path` (symbole exact) à `query` (texte libre, qui
  rate dès que le vocabulaire diffère).
- Les arêtes marquées INFERRED sont des suppositions : les vérifier dans le
  code.

Le dépôt suit le graphe courant (`graphify-out/graph.json`), pas ses
instantanés datés.

## 3. Typage : aucune tolérance

TypeScript (site et mobile) :
- Pas de `any`, sauf nécessité absolue accompagnée d'un commentaire qui
  l'explique. Pas de `@ts-ignore`.
- Props, paramètres et valeurs de retour typés explicitement dans les cas
  ambigus.
- Les types des réponses de l'API ne s'écrivent pas de mémoire : ils se
  vérifient contre le sérialiseur Django correspondant (les types écrits à la
  main dérivent ; cible : les générer depuis le schéma OpenAPI du serveur).
- Avant de dire une tâche finie : `npm run typecheck` dans le dossier touché.
  Corriger toutes les erreurs, n'en laisser aucune « pour plus tard ».

Python (serveur) :
- Signatures typées pour les fonctions de service.
- Argent en `Decimal`, jamais en `float`.

## 4. Code propre, petits fichiers

Découper par responsabilité, jamais un gros fichier fourre-tout.

- Un fichier de page ou de route **compose** des composants et appelle des
  fonctions ; il ne contient pas la logique métier.
- Serveur : la logique métier vit dans des modules de service, pas dans les
  vues ni les sérialiseurs. Les vues contrôlent l'accès, appellent le service,
  renvoient la réponse.
- Site : l'accès à l'API passe par `frontend/lib/` (client d'API), jamais par
  un `fetch` dispersé dans un composant.
- Mobile : un dossier par domaine dans `mobile/src/features/`, le partagé dans
  `mobile/src/shared/` et `mobile/src/core/`.
- Un fichier qui approche 150 à 200 lignes doit être découpé. Exceptions
  assumées : `backend/transporti_core/settings.py` (l'ordre de ses
  instructions garde la production) et les dictionnaires de traduction (ce
  sont des données).

## 5. Règles propres à ce projet

Sécurité et intégrité :
- Le rôle et l'identité viennent du jeton, jamais d'un paramètre envoyé par le
  client. Qui est client et qui est transporteur d'une mission se demande à
  `backend/logistics/participants.py`, source unique pour les deux canaux.
- Une réponse à quelqu'un qui n'a pas le droit ne révèle pas si l'objet
  existe : même réponse que pour un identifiant inconnu.
- Toute écriture qui touche le statut d'une mission, une offre, une demande ou
  de l'argent se fait dans une transaction, mission verrouillée **en premier**
  (`backend/logistics/verrous.py`).
- Messages, e-mails et notifications partent après l'enregistrement
  (`transaction.on_commit`), jamais au milieu d'une transaction.
- Aucune garde nouvelle ne doit faire échouer le démarrage en production pour
  une variable d'environnement absente sans que le fondateur soit prévenu
  avant le déploiement.
- Secrets et clés hors du code client, sauf les identifiants publics.

Langues et charte :
- Tout texte visible passe par l'i18n, en français et en arabe. Le site a une
  garde (`npm run typecheck` échoue sur du français en dur) ; le mobile a un
  test de parité des clés.
- RTL : propriétés logiques seulement (`ms-`, `me-`, `start`, `end`) ; pas de
  `textAlign: 'left'` ou `'right'` en dur sur mobile.
- Charte « Verre & Lumière » : réutiliser les composants existants, pas
  d'emoji, pas de style nouveau sans passer par `docs/DESIGN_SYSTEM.md`.
- Mobile : chaque élément interactif porte un `testID` et un
  `accessibilityLabel`, cible tactile de 44 dp au moins.

Tests et git :
- Une correction de comportement vient avec le test qui aurait attrapé le
  défaut.
- Les trois suites : serveur `python manage.py test` (toutes les
  applications, environ 11 minutes, à lancer en arrière-plan) ; mobile
  `npm test`, `npm run typecheck`, `npm run lint` ; site `npm run typecheck`,
  `npm run test:unit`, `npm run build`.
- Dans un `TestCase` Django, ce qui part par `transaction.on_commit` ne
  s'exécute qu'avec `captureOnCommitCallbacks(execute=True)`.
- Branches nommées `feature/…`, `fix/…`, `hotfix/…` ou `release/…` ; messages
  de commit au format conventionnel, sujet en casse de phrase. Les crochets
  sont dans `frontend/.husky` et demandent `npm ci` dans `frontend/`.
- Jamais de fusion dans `master` sans l'accord du fondateur : chaque fusion
  déclenche un déploiement.
- Le dépôt GitHub est public : n'y committer ni rapport décrivant des failles
  encore ouvertes, ni mot de passe, ni chemin personnel.

## 6. Qualité générale

- Commentaires courts, en français, qui expliquent le **pourquoi** d'une
  logique non évidente. La clarté passe avant l'astuce.
- Code explicite et lisible plutôt que compact.
- Après tout changement, résumer brièvement ce qui a été touché et pourquoi,
  et dire sans détour ce qui n'a pas été vérifié.
