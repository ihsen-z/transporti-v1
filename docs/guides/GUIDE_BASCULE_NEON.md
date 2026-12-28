# Passer la base de données de Render à Neon

Guide pas à pas pour le fondateur, écrit le 27/12/2026. Prévoir **une heure**.
Le site est coupé pendant environ 20 minutes (étapes 4 à 7).

**Pourquoi maintenant.** La base gratuite de Render expire le **05/01/2027**.
Ce jour-là, elle devient inaccessible. Render laisse ensuite 14 jours pour
passer à une offre payante, puis **efface la base et ses données**. L'offre
gratuite n'a aucune sauvegarde automatique : la seule copie est celle que vous
faites à l'étape 4.

**Le principe.** On arrête le serveur, on copie la base dans un fichier, on
recopie ce fichier dans Neon, on compare, puis on branche le serveur sur Neon.
L'ancienne base n'est jamais modifiée : tant qu'elle existe, on peut revenir en
arrière en deux minutes.

**Essai fait le 27/12/2026** avec ces commandes, entre deux bases PostgreSQL 18
locales remplies de données de test : copie identique, et le serveur a démarré
et accepté une connexion sur la copie. Les écrans de Render et de Neon, eux,
n'ont pas pu être essayés : un libellé peut différer légèrement.

---

## Avant de commencer

- [ ] L'accès à <https://dashboard.render.com>.
- [ ] **Docker Desktop** ouvert et prêt. Il fournit les outils PostgreSQL, rien
      d'autre à installer.
- [ ] Une fenêtre **PowerShell**, à garder ouverte **du début à la fin** : elle
      retient les deux adresses.

Vérifiez Docker :

```powershell
docker run --rm postgres:18 pg_dump --version
```

Attendu : `pg_dump (PostgreSQL) 18.x`. La première fois, le téléchargement
prend quelques minutes. Si vous lisez `Internal Server Error` ou `cannot
connect`, redémarrez Docker Desktop, puis recommencez.

> **Les deux adresses contiennent des mots de passe.** Ne les envoyez à
> personne, ne les collez ni dans une conversation ni dans un fichier du projet
> (le dépôt GitHub est public).

---

## Étape 1 — Relever l'adresse et la version de la base Render

1. Sur Render, ouvrez la **base de données** (pas le service `transporti_v1`).
2. Dans **Info**, section **Connections**, copiez l'**External Database URL**.
   Pas l'« Internal » : elle ne marche que depuis Render.
3. Dans PowerShell, lancez la commande suivante, puis collez l'adresse :

```powershell
$env:RENDER_URL = Read-Host "Adresse externe de la base Render"
```

4. Demandez sa version :

```powershell
'show server_version;' | docker run -i --rm -e RENDER_URL postgres:18 sh -c 'psql $RENDER_URL -At'
```

Notez le premier nombre, par exemple `18` pour `18.1`. **Si c'est 19 ou plus,
arrêtez-vous** : Neon n'accepte que les versions 14 à 18, il faut adapter la
suite.

## Étape 2 — Créer la base Neon

1. Créez un compte sur <https://console.neon.tech> (offre **Free**, sans carte).
2. **New Project**, puis :
   - **Project name** : `transporti` ;
   - **Region** : **AWS Europe (Frankfurt)**. Elle ne se change plus ensuite ;
   - **Postgres version** : **la même que celle notée à l'étape 1**.
3. **Create project**.
4. Cliquez **Connect** et **désactivez Connection pooling**. L'adresse ne doit
   **pas** contenir `-pooler`.
5. Copiez l'adresse complète, avec sa fin `?sslmode=require...`, et rangez-la
   dans votre gestionnaire de mots de passe.
6. Dans la même fenêtre PowerShell :

```powershell
$env:NEON_URL = Read-Host "Adresse directe de la base Neon"
```

**Ne collez pas encore cette adresse sur Render.** Le serveur créerait des
tables vides dans Neon, et la copie de l'étape 5 échouerait.

## Étape 3 — Noter les réglages actuels de Render

Dans le service `transporti_v1`, onglet **Environment**, copiez dans votre
gestionnaire de mots de passe les valeurs de `DATABASE_URL` et de
`DB_URL_OVERRIDE` (si elle existe). C'est ce qui permet le retour en arrière.

## Étape 4 — Arrêter le serveur et sauvegarder

1. Service `transporti_v1` > **Settings** > **Suspend Web Service**. Sans cela,
   une inscription faite pendant la copie serait perdue.

   Pendant l'arrêt, GitHub peut vous écrire que « Tâches planifiées
   (production) » a échoué : c'est normal.

2. Créez le dossier de sauvegarde, hors du projet :

```powershell
mkdir "$HOME\sauvegardes-transporti" -Force
```

3. Sauvegardez :

```powershell
docker run --rm -e RENDER_URL -v "$HOME\sauvegardes-transporti:/s" postgres:18 sh -c 'pg_dump -Fc --no-owner --no-acl -f /s/render.dump $RENDER_URL'
```

4. Vérifiez que le fichier est lisible et contient les tables :

```powershell
docker run --rm -v "$HOME\sauvegardes-transporti:/s" postgres:18 sh -c 'pg_restore --list /s/render.dump | grep -c TABLE.DATA'
```

Attendu : autour de 51, le nombre de tables au 27/12/2026. **Si c'est 0 ou une erreur, n'allez pas
plus loin** et relancez le serveur (**Resume Web Service**).

Le fichier contient des données personnelles : ne l'envoyez pas par e-mail et
ne le mettez jamais dans le dossier du projet.

## Étape 5 — Copier la sauvegarde dans Neon

```powershell
docker run --rm -e NEON_URL -v "$HOME\sauvegardes-transporti:/s" postgres:18 sh -c 'pg_restore --no-owner --no-acl --single-transaction --exit-on-error -d $NEON_URL /s/render.dump'
```

Aucun message = réussi. La copie se fait **en entier ou pas du tout** : si une
erreur apparaît, Neon est resté vide et vous pouvez relancer la commande.

## Étape 6 — Comparer les deux bases

Collez ce bloc en une fois. Il compte les lignes de chaque table des deux côtés.

```powershell
$requete = @'
select table_name || ' ' || (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I.%I', table_schema, table_name), false, true, '')))[1]::text
from information_schema.tables
where table_schema = 'public' and table_type = 'BASE TABLE'
order by table_name;
'@
$render = @($requete | docker run -i --rm -e RENDER_URL postgres:18 sh -c 'psql $RENDER_URL -At')
$neon = @($requete | docker run -i --rm -e NEON_URL postgres:18 sh -c 'psql $NEON_URL -At')
"Tables : Render $($render.Count), Neon $($neon.Count)"
if ($render.Count -gt 30 -and -not (Compare-Object $render $neon)) { "IDENTIQUES" } else { "DIFFERENTES : ne pas continuer"; Compare-Object $render $neon }
```

Attendu : le même nombre de tables (environ 51), puis `IDENTIQUES`.

Pour voir le détail, par exemple le nombre de comptes (`users_user`) :

```powershell
$neon
```

## Étape 7 — Brancher le serveur sur Neon

1. Service `transporti_v1` > **Environment** > **Edit** :

   | Variable | Action |
   | --- | --- |
   | `DATABASE_URL` | Remplacer par l'adresse Neon de l'étape 2 |
   | `DB_URL_OVERRIDE` | **Supprimer.** Elle passe avant `DATABASE_URL` : si elle reste, le serveur continue sur l'ancienne base |

2. Enregistrez avec **Save only** si le choix est proposé.
3. **Settings** > **Resume Web Service**.
4. Si aucun déploiement ne démarre tout seul : **Manual Deploy** > **Deploy
   latest commit**.
5. Dans **Logs**, attendez `Running migrations...`, puis `No migrations to
   apply.`, puis `Starting server...`.

   Une longue liste `Applying ... OK` veut dire que la base était vide :
   suspendez le service et reprenez à l'étape 5.

## Étape 8 — Vérifier

1. Ouvrez <https://transporti-v1.onrender.com/health/>. Attendu :
   `"database": "connected"`. Cela prouve qu'une base répond, **pas** que c'est
   Neon : d'où le point suivant.
2. Connectez-vous au site avec votre compte habituel. S'il est accepté, vos
   comptes ont bien suivi.
3. Dans Neon, ouvrez **SQL Editor** et lancez :

```sql
select user_id, created_at from token_blacklist_outstandingtoken order by created_at desc limit 3;
```

La première ligne doit dater de **votre connexion, il y a un instant** (heure
UTC, soit une heure de moins qu'à Tunis). C'est la preuve que le serveur écrit
dans Neon.

## Étape 9 — Terminer

1. Fermez la fenêtre PowerShell : elle oublie les deux adresses.
2. Gardez `render.dump` jusqu'à la mise en place des sauvegardes automatiques.
3. **Ne supprimez pas la base Render.** Laissez-la expirer seule : elle sert de
   filet jusqu'au 5 janvier.

---

## Revenir en arrière

Possible jusqu'au **05/01/2027**, tant que la base Render est ouverte.

1. Remettez les valeurs notées à l'étape 3 dans `DATABASE_URL` et
   `DB_URL_OVERRIDE`.
2. Enregistrez avec **Save and deploy**.

Ce qui a été écrit dans Neon entre-temps n'est pas recopié dans l'ancienne
base. Décidez donc vite, le jour même.

## En cas de problème

| Message | Cause et solution |
| --- | --- |
| `could not translate host name` | Adresse mal copiée, ou adresse « Internal » de Render. Reprenez l'étape 1. |
| `connection to server on socket` | La fenêtre PowerShell a été fermée : les adresses sont perdues. Relancez les deux commandes `Read-Host`. |
| `password authentication failed` | Mot de passe tronqué au collage. Recopiez l'adresse entière. |
| `server version mismatch` | La base est plus récente que l'outil. Remplacez `postgres:18` par la version de l'étape 1. |
| `unrecognized configuration parameter "transaction_timeout"` | Le projet Neon a une version plus ancienne que la base Render. Recréez-le avec la bonne version. |
| `relation ... already exists` | Neon n'était pas vide. Supprimez le projet Neon, recréez-le (étape 2) et reprenez à l'étape 5. |
| `/health/` indique `"database": "error"` | `DATABASE_URL` est mal collée. Corrigez-la, ou revenez en arrière. |
| Le serveur ne démarre plus | Lisez **Logs**. Si la cause n'est pas claire en 10 minutes, revenez en arrière. |

## Limites de l'offre gratuite de Neon

- La base se met en veille après 5 minutes sans requête et se réveille en
  quelques secondes. Le code le prévoit déjà.
- Une sauvegarde automatique chaque nuit reste à mettre en place (point 2.7 de
  la [feuille de route](../ROADMAP.md)).

## Sources, consultées le 27/12/2026

- Neon : <https://neon.com/docs/import/migrate-from-render>
- Neon et Django : <https://neon.com/docs/guides/django>
- Render, offre gratuite : <https://render.com/docs/free>
- Render, sauvegardes : <https://render.com/docs/postgresql-backups>
- Render, variables : <https://render.com/docs/configure-environment-variables>
