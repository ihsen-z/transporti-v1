# Transporti

Place de marché du **trajet retour à vide** en Tunisie : un transporteur publie
le trajet qu'il ferait de toute façon à vide, un client y réserve une place.
Corridor de lancement : Tunis – Sousse – Sfax. Paiement en espèces à la
livraison.

## Ce que contient le dépôt

| Dossier | Rôle | Pile |
| --- | --- | --- |
| [`backend/`](./backend/README.md) | API, règles métier, base de données | Django REST Framework, PostgreSQL |
| [`mobile/`](./mobile/README.md) | L'application des clients et des transporteurs : **le produit** | Expo (React Native), TypeScript |
| [`frontend/`](./frontend/README.md) | Site public, espace connecté réduit, administration | Next.js, Tailwind |
| [`docs/`](./docs/README.md) | Feuille de route, charte graphique, guides, décisions | — |
| `.github/workflows/` | Tests automatiques et tâches planifiées de production | GitHub Actions |
| `design-system/` | Maquettes HTML d'origine de la charte | — |
| `graphify-out/` | Graphe de connaissances du code (outil Graphify) | — |

## Par où commencer

- **Où va le projet :** [`docs/ROADMAP.md`](./docs/ROADMAP.md)
- **À quoi ça doit ressembler :** [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md)
- **Mettre en production :** [`docs/guides/GUIDE_MISE_EN_PRODUCTION_RENDER.md`](./docs/guides/GUIDE_MISE_EN_PRODUCTION_RENDER.md)
- **Tester sur émulateur :** [`docs/guides/GUIDE_LANCEMENT_EMULATEUR.md`](./docs/guides/GUIDE_LANCEMENT_EMULATEUR.md)
- **Démarrer en local :** [`backend/README.md`](./backend/README.md), puis
  [`mobile/README.md`](./mobile/README.md) ou [`frontend/README.md`](./frontend/README.md)

## En production

| Service | Adresse | Hébergement |
| --- | --- | --- |
| API | `https://transporti-v1.onrender.com` | Render (offre gratuite) |
| Site | `https://transporti-frontend.onrender.com` | Render (offre gratuite) |

Chaque fusion dans `master` déclenche un déploiement automatique.

Les deux services gratuits s'endorment après 15 minutes sans visite (25 à 40
secondes pour se réveiller, mesurées le 25/12/2026). Le workflow « Tâches
planifiées » devait réveiller le serveur toutes les 10 minutes ; en pratique
GitHub ne le lance qu'une dizaine de fois par jour. Le remède est décrit dans
[`docs/PLAN_LANCEMENT_PILOTE.md`](./docs/PLAN_LANCEMENT_PILOTE.md) : serveur en
offre payante et réveil par un planificateur externe.

## Règles de travail

- Une branche par sujet, nommée `feature/…`, `fix/…`, `hotfix/…` ou `release/…`.
- Rien n'entre dans `master` sans pull request et tests verts.
- Les trois suites doivent passer : serveur (`manage.py test`, toutes les
  applications), mobile (`npm test`, `npm run typecheck`, `npm run lint`), site
  (`npm run typecheck`, `npm run test:unit`, `npm run build`).
- Les crochets git vivent dans `frontend/.husky` : il faut `npm ci` dans
  `frontend/` pour pouvoir committer (nom de branche, format du message) et
  pousser (build du site).
