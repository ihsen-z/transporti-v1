# Plan de lancement en ligne — public réduit (moins de 500 utilisateurs)

**Rédigé le 25 décembre 2026**, à la suite de l'audit général du même jour.
Objectif : mettre Transporti entre les mains de vrais utilisateurs par le chemin
le plus court et le moins cher, sans rien construire de plus que nécessaire.

## En une phrase

Garder l'hébergement actuel, payer **un seul service (environ 22 DT par mois)**
pour que le serveur ne s'endorme plus, brancher quatre comptes gratuits, et
distribuer l'application Android **par un lien direct (APK)** sans attendre le
Play Store. Premiers utilisateurs réels possibles **environ deux semaines après
le jour 1**, si les comptes du fondateur sont créés dans les trois premiers jours.

## 1. Ce qu'on ne fait pas (c'est là qu'on gagne le temps)

| On ne fait pas | Pourquoi |
| --- | --- |
| Attendre le Play Store | Un compte personnel récent doit faire un test fermé de 12 testeurs pendant 14 jours avant la production. On le lance en parallèle, il ne bloque rien. |
| Changer d'hébergeur | Render fonctionne déjà. Les alternatives (Fly.io, Railway) n'ont plus de vraie offre gratuite ; migrer coûterait des jours pour rien. |
| Déplacer le site sur Netlify | L'offre gratuite actuelle de Netlify compte 15 crédits par mise en ligne sur 300 par mois, soit 20 mises en ligne au plus. Le site reste sur Render. |
| Paiement en ligne | Coupé. Le pilote est en espèces. |
| iOS | Android seulement. |
| Canal « classique » | Fermé par l'interrupteur. Seuls les trajets retour sont ouverts. |
| Nom de domaine | Facultatif pour le pilote : les adresses `onrender.com` suffisent. |

## 2. L'hébergement cible et son coût

| Brique | Choix | Coût | Limite à connaître |
| --- | --- | --- | --- |
| Serveur (API) | Render, offre Starter (0,5 CPU, 512 Mo), toujours allumé | 7 USD par mois, environ 22 DT | Une seule instance : c'est suffisant pour 500 utilisateurs d'un pilote. |
| Site | Render gratuit (inchangé), tenu éveillé par un appel toutes les 10 minutes | 0 | 750 heures gratuites par mois pour tout le compte ; un seul service gratuit éveillé en consomme 744. Le serveur payant n'en consomme pas. |
| Base de données | Neon, offre gratuite | 0 | 1 Go et 100 heures de calcul par mois ; elle se met en veille après 5 minutes sans requête. |
| Fichiers (photos, pièces KYC) | Backblaze B2 | 0 jusqu'à 10 Go | Au-delà, environ 0,007 USD par Go et par mois. |
| E-mails | Brevo, offre gratuite | 0 | Quota quotidien à relever sur leur page de tarifs (300 par jour annoncés dans notre guide, non revérifié). |
| Réveil et tâches horaires | cron-job.org | 0 | Remplace GitHub Actions, qui ne tient pas l'horaire (une dizaine d'exécutions par jour au lieu de 144). |
| Alerte de panne | UptimeRobot | 0 | Surveille `/health/` et envoie un e-mail. |
| Erreurs | Sentry, offre gratuite | 0 | Serveur et application mobile. |
| Builds Android | Expo (EAS), offre gratuite | 0 | 15 builds Android par mois ; mises à jour à distance pour 1 000 utilisateurs actifs. |
| Play Store | Compte développeur | 25 USD une fois, environ 78 DT | Lancé en parallèle. |

**Budget du pilote sur trois mois : environ 145 DT** (3 × 22 DT + 78 DT), sur
les 5 000 DT disponibles. Taux retenu : 1 USD ≈ 3,1 DT, à vérifier, ainsi que le
moyen de paiement en devises (carte technologique internationale).

**Variante à 0 DT par mois** : laisser le serveur en offre gratuite, réveillé par
cron-job.org. Elle n'est pas recommandée : le quota de 750 heures ne couvre
qu'un service éveillé, donc le site s'endormirait (25 secondes d'attente
mesurées), et le serveur gratuit n'a que 0,1 CPU. À garder comme repli si le
paiement en devises pose problème.

## 3. Le déroulé

### Jours 1 à 3 — le fondateur, pas à pas avec Claude (environ 4 heures en tout)

| Jour | Action | Durée |
| --- | --- | --- |
| 1 | Sauvegarder la base actuelle à la main (`pg_dump`). **La base Render expire le 05/01/2027.** | 15 min |
| 1 | Créer le compte Neon, restaurer la sauvegarde, coller la nouvelle adresse sur Render **et retirer `DB_URL_OVERRIDE`** (il passe avant `DATABASE_URL`). Vérifier `/health/` et une connexion. | 1 h |
| 1 | Fusionner les deux corrections de l'audit (dépendances et filtres ; priorité 1). | 15 min |
| 2 | Backblaze B2 : créer le dépôt de fichiers, coller les clés sur Render, retirer `ALLOW_EPHEMERAL_MEDIA`. Sans cela les photos et pièces KYC disparaissent à chaque redémarrage. | 45 min |
| 2 | Brevo : créer le compte, coller la clé et l'adresse d'expéditeur (`DEFAULT_FROM_EMAIL`). Choisir une adresse de contact et la poser dans `SUPPORT_EMAIL`. | 30 min |
| 2 | Créer le compte administrateur de production (variables `ADMIN_*`). | 10 min |
| 3 | Passer le serveur en offre Starter sur Render. | 5 min |
| 3 | cron-job.org : trois tâches (réveil du site toutes les 10 min, tâches horaires, tâches de nuit) avec `CRON_SECRET`. | 30 min |
| 3 | UptimeRobot sur `/health/` et compte Sentry (deux clés à coller). | 30 min |

### Jours 4 à 8 — Claude, dans le code

Seulement ce qui ferait échouer un essai sur le terrain. Le reste de l'audit attend.

| # | Travail | Pourquoi maintenant |
| --- | --- | --- |
| 1 | Mobile : compresser les photos avant envoi et allonger le délai des envois de fichiers | Les pièces KYC sont obligatoires ; en 3G l'envoi échoue aujourd'hui. |
| 2 | Mobile : afficher « erreur, réessayer » au lieu d'une liste vide (5 écrans) et ne plus perdre un message non envoyé | Un transporteur croirait n'avoir aucune demande. |
| 3 | Mobile : lien vers la politique de confidentialité dans le build et à l'inscription ; permissions inutiles retirées | Exigé par Google, et honnête envers les utilisateurs. |
| 4 | Mobile : Sentry et mises à jour à distance (`expo-updates`) | Voir les plantages et corriger sans faire réinstaller l'APK. |
| 5 | Site : rendre le contenu des pages dans le HTML (le fournisseur d'authentification renvoie une page vide) | Les pages Conditions et Confidentialité sont illisibles pour Google et les aperçus de partage. |
| 6 | Serveur : connexion dédiée des administrateurs (jeton court, session unique), site et serveur ensemble | Seul constat de sécurité de priorité 1 encore ouvert. |
| 7 | Sauvegarde automatique de nuit vers B2 et un essai de restauration | Aucune sauvegarde n'existe aujourd'hui. |

### Jours 9 et 10 — recette

- Build `pilote` (APK), installé sur deux ou trois téléphones réels.
- Un parcours complet de bout en bout sur la production : inscription, KYC,
  publication d'un trajet retour, demande, acceptation, livraison avec le code,
  avis. En français et en arabe.
- Liste de contrôle « feu vert » de la section 5.

### À partir du jour 11 — ouverture par vagues

| Vague | Qui | Combien | On regarde |
| --- | --- | --- | --- |
| 1 | Transporteurs et clients connus du fondateur, corridor Tunis – Sousse – Sfax | 20 à 30 | Chaque inscription, chaque KYC, chaque mission : rien ne doit rester bloqué. |
| 2 | Bouche-à-oreille et groupes de transporteurs | 100 à 150 | Taux de KYC terminés, missions livrées, messages au support. |
| 3 | Publicité ciblée à petit budget | jusqu'à 500 | Tenue du serveur, coût par inscrit. |

Passer à la vague suivante seulement si la précédente n'a laissé aucun parcours
bloqué pendant une semaine.

**En parallèle dès le jour 11** : ouvrir le compte Google Play et lancer le test
fermé avec les utilisateurs de la vague 1 comme testeurs (12 au minimum, 14 jours
sans interruption). Le Play Store arrive ainsi vers la fin de la vague 2, sans
avoir retardé le lancement.

## 4. Décisions à prendre par le fondateur avant le jour 9

| Décision | Proposition pour le pilote |
| --- | --- |
| Commission en espèces | L'afficher et l'enregistrer comme dette, mais **ne pas la réclamer pendant le pilote**. On mesure ainsi le volume réel sans friction, et la question de l'encaissement se tranche avec des chiffres. |
| Pages Conditions et Confidentialité | Remplir les blancs (identité, contact). Une personne physique suffit pour un pilote ; la société peut venir après. |
| Adresse de contact | Une adresse e-mail et un numéro WhatsApp. Le domaine `transporti.tn` appartient à un autre : il est retiré des e-mails, et reste à retirer de deux écrans du site. |
| Dépôt GitHub public ou privé | Le rendre privé : il contient des audits internes et les mots de passe des comptes de démonstration. |
| Nom et logo | Peuvent attendre la fiche Play Store. |

## 5. Feu vert avant d'inviter le premier utilisateur

- [ ] La base est sur Neon, `/health/` répond, une sauvegarde a été restaurée une fois pour essai.
- [ ] Une photo envoyée est toujours là après un redéploiement.
- [ ] L'e-mail de mot de passe oublié arrive.
- [ ] Les tâches horaires répondent 200 (offres expirées, avis révélés).
- [ ] Le serveur répond en moins de 2 secondes après une nuit sans visite.
- [ ] Une alerte de panne arrive par e-mail quand on coupe le serveur pour essai.
- [ ] Un parcours complet réussit sur un vrai téléphone, en français et en arabe.
- [ ] Les pages légales sont remplies et lisibles depuis l'application.
- [ ] `master` n'accepte plus de fusion avec des tests rouges.

## 6. Risques et parades

| Risque | Parade |
| --- | --- |
| La base Render expire le 05/01 avant la bascule | Jour 1 du plan. S'il n'y a que des données de test, repartir d'une base vide est encore plus rapide. |
| Paiement en devises refusé | Variante à 0 DT par mois (section 2). |
| 12 testeurs introuvables pour le Play Store | L'APK direct reste le canal du pilote ; le Play Store n'est pas sur le chemin critique. |
| Quota gratuit dépassé (Neon, Brevo, Expo) | À 500 utilisateurs on en est loin ; l'alerte de chaque service prévient avant. |
| Faille connue de Next.js 14 | Montée de version à planifier après le lancement de la vague 1 ; le site n'utilise ni les actions serveur ni l'optimiseur d'images sur des fichiers d'utilisateurs. |
| Commission contournée | Sans objet tant qu'elle n'est pas réclamée (section 4). |

## 7. Ce qui attend après le pilote

Le reste du rapport d'audit : montée de Next.js, requêtes lentes des listes,
tests de concurrence, accessibilité du site, ménage du dépôt et de la
documentation, protection de `master` par un contrôle unique.

## Sources des prix (relevés le 25/12/2026, à revérifier avant de payer)

- Render : <https://render.com/pricing>, <https://render.com/docs/free>
- Neon : <https://neon.com/docs/introduction/plans>
- Netlify : <https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/>
- Backblaze B2 : <https://www.backblaze.com/cloud-storage/pricing>
- Expo : <https://expo.dev/pricing>
- Google Play, test fermé : <https://support.google.com/googleplay/android-developer/answer/14151465>
