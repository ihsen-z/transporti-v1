# Feuille de route de Transporti

**Mise à jour : 25 décembre 2026**, après l'audit général. Ce document remplace `BACKLOG.md` pour
tout ce qui reste à faire. Il se lit de haut en bas : chaque étape débloque la
suivante.

Deux colonnes reviennent partout :
**Fondateur** = ce que seul le fondateur peut faire (comptes, secrets, argent,
juridique). **Claude** = ce qui se fait dans le code, sans attendre.

## Où en est le projet

| Zone | État au 25/12/2026 |
| --- | --- |
| Serveur (`backend/`) | 11 applications Django, 793 tests. En ligne sur Render, mais endormi la plupart du temps (voir l'audit ci-dessous). |
| Mobile (`mobile/`) | Expo 54, 19 écrans, 20 domaines fonctionnels, 555 tests verts. Recette complète sur émulateur Android 16, en français et en arabe. Pas encore sur le Play Store. |
| Site (`frontend/`) | Next.js 14, 51 pages (public, espace connecté réduit, administration), 107 tests unitaires. En ligne sur Render. |
| Charte | « Verre & Lumière » v2 appliquée au site et à l'application, test de parité automatique. |
| Production | `master` = `0d2563a3`. Déploiement automatique à chaque fusion. Le réveil du serveur par GitHub Actions ne tient pas son rythme : une dizaine d'exécutions par jour au lieu de 144. |
| Dépôt | Public. Outillage d'agents et instantanés du graphe sortis du suivi le 25/12 (4 406 fichiers suivis avant, 1 339 après). |

## Audit du 25/12/2026 et suites

Un audit complet (sécurité, logique métier, site, performance, mobile, tests,
exploitation) a noté le projet 11/20 : code d'un bon niveau pour un MVP,
production incapable de porter un pilote en l'état. Le chemin vers le pilote
est dans [`PLAN_LANCEMENT_PILOTE.md`](./PLAN_LANCEMENT_PILOTE.md) ; il remplace
les étapes 2 et 4 ci-dessous pour l'ordre et les délais.

| Lot | Contenu | État |
| --- | --- | --- |
| P0 | Filtres de la liste publique (erreur 500), Django 5.2.20, DRF 3.18.3, Pillow 13 | PR 48 ouverte |
| P1 | Réservation, contre-offre et livraison verrouillées ; exports CSV ; garde du jeu de test ; redirection de connexion ; en-têtes de sécurité ; CI du serveur entièrement bloquante | PR 49 ouverte |
| P2 | Mobile : erreurs réseau, photos, serveur endormi, lien de confidentialité, permissions. Site : contenu rendu dans le HTML, `robots`, `sitemap`, modales et libellés accessibles. Tests : concurrence, rôles, accès à l'objet d'un autre, tests unitaires du site, audit des dépendances | Branche `fix/audit-p2` |
| P3 | Ménage du dépôt et de la documentation, requêtes lentes des listes, erreurs avalées | Branche `fix/audit-p2` |

Reste ouvert après ces lots :

- **Connexion dédiée des administrateurs** : un jeton ordinaire ouvre encore
  l'administration. Site et serveur sont à changer ensemble.
- **Commission en espèces** : contournable tant que la décision 3.1 n'est pas prise.
- **Next.js 14** porte une alerte de sécurité critique ; la montée de version
  est un chantier à part, après le lancement.
- **Mises à jour à distance et remontée de plantages sur mobile** : attendent
  les comptes Expo et Sentry.
- **Protection de `master`** : la règle est prête mais ne doit pas être
  importée tant que les contrôles sont filtrés par dossier.

## Étape 1 — Fusionner et déployer · TERMINÉE le 10/12

- [x] PR 24 (charte v2, arabe, clavier Android 15+, textes du serveur traduisibles) fusionnée et déployée.
- [x] PR 21 (réveil du serveur et tâches planifiées par GitHub Actions) fusionnée ; premier réveil réussi.
- [x] Intégration continue verte sur `master` (serveur, mobile, site).
- [ ] **Fondateur :** enregistrer `CRON_SECRET` dans GitHub (Settings → Secrets and variables → Actions), même valeur que sur Render. Sans lui le réveil tourne, mais ni les tâches horaires ni les tâches de nuit.

## Étape 2 — Une production qui tient · avant le 5 janvier 2027

La base de données gratuite de Render **expire le 05/01/2027**. C'est la seule
échéance dure du projet.

| # | Action | Qui | Échéance |
| --- | --- | --- | --- |
| 2.1 | Créer un compte Neon (Postgres gratuit, sans expiration) et une base | Fondateur | 20/12 |
| 2.2 | Copier les données Render → Neon, coller la nouvelle `DATABASE_URL` sur Render | Fondateur, pas à pas avec Claude | 27/12 |
| 2.3 | Vérifier après bascule : `/health/`, connexion, une mission de bout en bout | Claude | 27/12 |
| 2.4 | Compte Brevo et clé d'envoi : e-mails de vérification et de mot de passe oublié | Fondateur | 31/12 |
| 2.5 | Compte Backblaze B2 : stockage durable des photos et pièces KYC, puis retirer `ALLOW_EPHEMERAL_MEDIA` | Fondateur, puis Claude | 31/12 |
| 2.6 | Créer le compte administrateur de production (variables `ADMIN_*`) | Fondateur | 31/12 |
| 2.7 | Sauvegarde automatique de la base vers B2, une fois par nuit, et un essai de restauration. `scripts/backup_db.sh` ne convient pas : il ne vise qu'un conteneur Docker local | Claude, après 2.5 | 05/01 |

Au 25/12, 2.1 et 2.2 ne sont pas faits : la bascule de la base est la première
action du plan de lancement. Attention, `DB_URL_OVERRIDE` passe avant
`DATABASE_URL` : il faut le retirer sur Render, sinon la bascule n'a aucun effet.
Marche à suivre : [`guides/GUIDE_BASCULE_NEON.md`](./guides/GUIDE_BASCULE_NEON.md).

Tant que 2.5 n'est pas fait, les fichiers envoyés disparaissent à chaque
redémarrage du serveur, donc à chaque réveil et pas seulement à chaque
redéploiement : pas de vrai utilisateur avant.

## Étape 3 — Décisions du fondateur · en parallèle de l'étape 2

Rien de ceci ne se code avant d'être tranché.

| # | Décision | Pourquoi elle bloque |
| --- | --- | --- |
| 3.1 | Taux de commission et façon de l'encaisser quand le client paie en espèces | Le serveur signale un écart entre le taux attendu et le taux enregistré à chaque livraison ; le plafond de dette (`COMMISSION_DEBT_LIMIT`) dépend de la réponse |
| 3.2 | Structure juridique (société, patente) | Nécessaire au compte Play Store et aux mentions légales |
| 3.3 | Compléter les blancs des pages Conditions et Confidentialité | Exigées par Google Play |
| 3.4 | Nom définitif et logo | Icône de l'application, fiche Play Store |
| 3.5 | Budget : 5 000 DT, répartition entre comptes, publicité et pilote | Dimensionne l'étape 5 |

## Étape 4 — Publier sur le Play Store · janvier 2027

| # | Action | Qui |
| --- | --- | --- |
| 4.1 | Compte Google Play Console (25 USD, une fois) et compte Expo | Fondateur |
| 4.2 | Icône, écran de démarrage, captures d'écran FR et AR, texte de la fiche | Claude, après 3.4 |
| 4.3 | Build `pilote` (APK) pour téléphones réels, recette sur 2 ou 3 appareils | Claude lance, fondateur teste |
| 4.4 | Notifications push en production : le code est prêt (PR 46, fusionnée le 25/12) et les textes sont traduits. Il manque `google-services.json` et la clé Firebase donnée à Expo, puis un nouveau build | Fondateur (clés), Claude (build) |
| 4.5 | Build `production` (AAB), piste de test interne, puis test fermé | Claude prépare, fondateur soumet |
| 4.6 | Formulaires Play : sécurité des données, suppression de compte, classification | Claude rédige, fondateur valide |
| 4.7 | Passage en production | Fondateur |

Google impose aux nouveaux comptes personnels un test fermé de 14 jours avec
12 testeurs avant la production : à lancer tôt, les transporteurs pilotes
peuvent servir de testeurs.

## Étape 5 — Pilote terrain · février 2027

Corridor Tunis – Sousse – Sfax, paiement en espèces.

| # | Action | Mesure de réussite |
| --- | --- | --- |
| 5.1 | Recruter 10 à 15 transporteurs, vérifier leur KYC à la main | 10 comptes vérifiés |
| 5.2 | Amener les premiers clients (bouche-à-oreille, groupes Facebook du corridor) | 30 demandes |
| 5.3 | Suivre chaque mission à la main la première quinzaine | 20 missions livrées |
| 5.4 | Relever chaque semaine les chiffres du `DICTIONNAIRE_KPI.md` | Taux de mise en relation, délai, annulations |
| 5.5 | Corriger au fil de l'eau ce que le terrain révèle | Aucun bloquant ouvert plus de 48 h |

Sortie du pilote : décider de continuer, d'ajuster le modèle ou d'arrêter, sur
les chiffres.

## Chantier technique de fond · Claude, entre les étapes

Aucun n'est bloquant pour le lancement. Classés par rendement.

| # | Chantier | Constat |
| --- | --- | --- |
| ~~T1~~ | Découper les gros fichiers du site | Fait du 12 au 13/12 : les dix-sept pages de plus de 600 lignes sont découpées en composants et en fonctions voisines. Plus aucune page ne dépasse 330 lignes, hors `JobDetailScreen.tsx` (475) et `UserDetailDrawer.tsx` (433). Les deux dictionnaires de traduction (2 400 à 2 600 lignes) sont des données et restent entiers |
| ~~T2~~ | Découper les gros fichiers du serveur | Fait le 11/12 : `logistics/serializers`, `analytics/services`, `payments/services` et `logistics/views/jobs` sont des paquets de fichiers de moins de 200 lignes. `transporti_core/views_admin`, `payments/views`, `users/views` et `trust/models` ont suivi le 14/12. Seul `settings.py` (801 lignes) reste entier, par choix : ses instructions dépendent de leur ordre et gardent la production, le découper ferait courir un risque sans gain de lecture |
| ~~T3~~ | Tests de l'application `analytics` | Fait le 11/12 : 33 tests. Correctif au passage : le jour était calculé en UTC au lieu de l'heure de Tunis |
| ~~T4~~ | Retirer le temps réel fantôme | Fait le 11/12 : `realtime_api` et `channels` retirés |
| T5 | Traduire ce qui reste en français seul | Fait le 15/12 : notifications push et e-mails en arabe, selon la langue choisie dans l'application ou sur le site. Fait le 16/12 : écrans connectés du site, contenu de ses notifications, noms des villes ; `npm run typecheck` échoue désormais si un texte français y est écrit en dur (`frontend/scripts/verifie-textes.cjs`). Restent la page d'aide publique et les pages juridiques (après validation), l'administration (français seulement, par choix), et une relecture des textes arabes par une personne arabophone. Le canal classique et le paiement en ligne, fermés, restent en français |
| ~~T6~~ | Défauts d'écran connus | Fait le 16/12 : le compteur de résultats de la recherche mobile est sur une pastille claire, lisible quand il défile sur le bandeau bleu |
| ~~T9~~ | Polices embarquées dans le dépôt | Fait le 14/12 : Inter et Cairo sont servies depuis `frontend/app/fonts`, le build ne dépend plus de Google Fonts |
| ~~T10~~ | Défauts relevés en recette du site | Fait le 14/12 : un trajet du lendemain n'est plus annoncé « expire aujourd'hui » ; la carte véhicule n'invite plus un visiteur à ajouter une photo ; une erreur d'enregistrement des paramètres s'affiche enfin ; code mort retiré des paramètres |
| ~~T7~~ | Parcours jamais recettés à l'écran | Fait le 16/12 sur le site (litige, suppression de compte, portefeuille et favoris du client). La recette a corrigé : un client de trajet retour ne pouvait pas ouvrir de litige ; l'autre partie n'était jamais prévenue ; un litige rejeté laissait la conversation verrouillée ; on pouvait fermer son compte en pleine mission ou avec un litige ouvert ; annonces, offres et demandes restaient en ligne après la fermeture ; biographie et adresse n'étaient pas effacées. La suppression de compte existe maintenant aussi sur le site, comme Google Play l'exige (lien à donner : `/aide#compte`) |
| ~~T8~~ | Ménage du dépôt | Fait le 25/12 : `.agents/`, instantanés datés du graphe et caches sortis du suivi ; `deploy.yml` (qui ne déployait rien), `backend/crontab`, `docker-compose.production.yml`, `nginx/`, le gabarit `.env.production.template` et le menu de développement supprimés ; `CLAUDE.md` réécrit pour ce projet. Reste : passer le site à une version de Next.js sans alerte de sécurité |

## Après le lancement · à décider sur les chiffres du pilote

- Paiement en ligne (Konnect) : le code existe, désactivé.
- Canal classique pour les sociétés (`CLASSIC_CHANNEL_ENABLED`) : différé.
- Version iOS.
- Extension à d'autres corridors.

## Calendrier

| Période | Jalon |
| --- | --- |
| 10/12/2026 | Étape 1 terminée |
| 10/12 → 05/01 | Étape 2 (base migrée **avant le 05/01**) et étape 3 |
| Janvier 2027 | Étape 4 : builds, test fermé de 14 jours, Play Store |
| Février 2027 | Étape 5 : pilote terrain |
| Mars 2027 | Bilan du pilote, décision sur la suite |
