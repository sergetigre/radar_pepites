# Pipeline RadarPépites — Notice d'utilisation

Outil **local uniquement**, séparé du site public (`web-next`) : la
collecte ouvre un vrai navigateur Chrome pour contourner la protection
Cloudflare de Sofascore, ce qui ne peut tourner que sur votre machine —
jamais sur Vercel. Le site peut seulement demander un lancement à ce PC
(section 5).

---

## 1. Prérequis

- Python avec les dépendances du projet (`pip install -r requirements.txt`).
- Google Chrome installé (utilisé par `undetected-chromedriver`).
- `config/.env` avec `DATABASE_URL` renseignée (même base Neon que le site).
- Pour la vue visuelle (section 2) : Node.js + `npm install` une première
  fois dans `tools/pipeline-ui/` (même `DATABASE_URL` à copier dans
  `tools/pipeline-ui/.env.local`).
- Si le bouton ▶ ne fait rien (exécution instantanée sans logs) : ajouter
  `PYTHON_BIN=<chemin complet vers python.exe>` dans
  `tools/pipeline-ui/.env.local`. Sur certaines installs Windows, la
  commande `python` nue pointe vers le stub "App Execution Alias" du
  Microsoft Store, qui plante silencieusement quand il est lancé depuis
  Node.js (pas depuis un terminal) — trouver le vrai chemin avec
  `where python` en PowerShell (prendre l'entrée qui n'est **pas** dans
  `AppData\Local\Microsoft\WindowsApps`).

---

## 2. Vue visuelle (recommandé)

```bash
cd tools/pipeline-ui
npm run dev
```

Ouvre `http://localhost:3000` (sous Windows, `npm.cmd run dev` si PowerShell
refuse `npm`). De haut en bas :

- **Le bandeau** dit si les données sont à jour, si une collecte attend d'être
  chargée, ou quelle étape bloque. **Tout mettre à jour** lance
  `tools/maj_quotidienne.py`, comme le passage automatique. **Charger la
  collecte** reprend seulement silver, public et score. La mise à jour
  continue si la page est fermée, pas si le terminal l'est.
- **Les étapes** forment une chaîne, de Sofascore aux Vues Gold. ▶ lance l'étape
  **et toutes les suivantes**, pour la saison en cours. Décocher « Enchaîner les
  étapes suivantes » pour n'en lancer qu'une. ▶ devient un bouton d'arrêt pendant
  que l'étape tourne. Cliquer sur la case montre ses
  derniers passages. Une seule opération tourne à la fois.
- **L'historique du mois** : un passage par ligne, avec la durée de chaque
  étape. Cliquer pour lire les erreurs et le journal.
- **Ce que contient la base** : joueurs par championnat, et combien ont joué
  entre les deux dernières collectes.

**Arrêter** ferme le programme et le navigateur qu'il a ouvert. Pour une mise
à jour lancée ailleurs (passage automatique), le bouton la marque seulement
comme arrêtée.

Pas de **Pause** : les scripts Python n'ont pas de mécanisme pour
suspendre puis reprendre une collecte en cours (contrairement à Images,
qui est incrémental et peut être relancé sans tout refaire, FBref/Sofascore
repartiraient de zéro). Arrêter puis relancer plus tard est l'équivalent
pratique.

C'est un **outil d'affichage/déclenchement, pas un éditeur** : la structure
du pipeline (quelles étapes existent, dans quel ordre) est fixe, définie
dans `tools/pipeline-ui/lib/pipelineConfig.ts` — on n'y glisse-dépose pas de
nouvelles étapes.

Comme le reste de l'outillage pipeline, c'est **local uniquement** : les
clics passent par un petit serveur Next.js local qui exécute
`tools/maj_quotidienne.py` ou `tools/run_step_cli.py` (même mécanisme, même traçabilité que ci-dessous),
jamais déployé publiquement.

---

## 3. Alternative : tableau de bord Streamlit

Depuis la racine du projet :

```bash
streamlit run tools/pipeline_dashboard.py
```

Ouvre automatiquement un onglet navigateur (`http://localhost:8501`, ou le
port suivant disponible si occupé). Laissez le terminal ouvert tant que vous
l'utilisez ; `Ctrl+C` pour l'arrêter.

L'écran est organisé en 3 blocs, dans l'ordre où ils doivent être lancés :

### ① Collecte

| Bouton | Ce qu'il fait | Durée observée |
|---|---|---|
| FBref (5 ligues) | Scrape fbref.com (Big 5) | ~15-20 min |
| Sofascore stats + profils (10 ligues) | Scrape Sofascore (stats + bios joueurs), via navigateur réel | ~30 min |
| Images (logos, photos joueurs) | Télécharge les médias manquants vers `public.media_assets` | Rapide une fois la base déjà peuplée (ne retélécharge que les nouveaux) |

### ② Consolidation

| Bouton | Ce qu'il fait |
|---|---|
| Bronze → Silver | Nettoie et fusionne les CSV bruts dans `silver.*` |

### ③ Modélisation

| Bouton | Ce qu'il fait |
|---|---|
| Silver → Public | Reconstruit `dim_*` et `fact_stats` |
| Score Pépite | Recalcule percentiles + pondération + Score Pépite |
| Vues Gold | Redéploie les vues `gold.*` (rapide, pas de scraping) |

**Ordre recommandé pour une mise à jour complète :** les 3 blocs de haut en
bas, de gauche à droite dans chaque bloc. Chaque étape attend la fin de la
précédente — un bouton reste bloqué/grisé pendant qu'une étape tourne.

### Historique des données

- **Bronze** : un fichier daté par collecte. Les anciens sont déplacés dans
  `_ARCHIVES_DOUBLONS/`, jamais supprimés.
- **Silver** : le dernier état nettoyé.
- **Gold** : le dernier état, plus les états précédents dans
  `public.fact_saison_historique` (stats et Score Pépite) et
  `public.valeur_marchande_historique`. La vue `gold.vue_evolution_joueur`
  donne l'évolution d'une collecte à l'autre.

L'historique s'écrit à l'étape **Score Pépite**. Il faut donc aller jusqu'à
cette étape après chaque collecte : une collecte jamais consolidée n'apparaît
pas. Relancer l'étape sans nouvelle collecte remplace le dernier état. Un seul
état est gardé par semaine, le plus récent.

### Historique des lancements

En bas de page : chaque lancement (manuel ou en ligne de commande, voir
plus bas) apparaît avec sa date, sa durée et son statut (🟢 succès /
🔴 échec / 🟡 en cours). En cas d'échec, un expander affiche les logs
d'erreur.

---

## 4. Alternative en ligne de commande

Pour un run long sans garder l'onglet Streamlit ouvert (ex. lancer le soir
et vérifier le lendemain) :

```bash
cd tools
python run_step_cli.py fbref sofascore images     # étapes dans l'ordre donné
python run_step_cli.py --all-collecte              # raccourci : fbref + sofascore + images
python run_step_cli.py silver public score gold_views
```

Même traçabilité que les boutons du dashboard (même table
`public.pipeline_runs`) — l'historique du dashboard reflète aussi les runs
lancés en ligne de commande.

---

## 5. Mise à jour automatique chaque jour

À lancer une seule fois, depuis la racine du projet :

```powershell
powershell -ExecutionPolicy Bypass -File tools\programmer_maj.ps1
```

Le Planificateur de tâches Windows lance alors `tools/maj_quotidienne.py`
chaque jour à 7 h (`-Heure 06:30` pour changer, `-Supprimer` pour arrêter).
Le PC doit être allumé ou en veille, avec la session ouverte. S'il est éteint
à cette heure, la mise à jour part dès que possible ensuite.

Contenu d'un passage, dans l'ordre (`CHAINE` dans `tools/pipeline_shared.py`) :
1. Sofascore puis FBref, **saison en cours seulement**.
2. Fins de contrat et valeurs, puis profils des nouveaux joueurs et d'un joueur
   U23 sur 28, pour rafraîchir les valeurs marchandes sur un mois.
3. Matchs terminés depuis la veille, avec les statistiques de chaque joueur
   (`etl/extract/datafc_matchs.py`), une requête par match. Le premier passage
   reprend les 5 dernières journées, soit environ 450 matchs (52 min). Ils vont
   dans `public.matchs` et `public.matchs_joueurs`, sans passer par silver.
   Les prochains matchs de chaque championnat remplacent les précédents dans
   `public.prochains_matchs`.
   `python etl/load/load_matchs.py` les recharge depuis les fichiers bronze.
4. Statistiques avancées (`etl/extract/datafc_stats_avancees.py`) : duels, centres,
   dernier tiers, erreurs, sorties de gardien. Elles vont dans
   `public.stats_avancees`, sans passer par silver. Le premier passage reprend
   aussi les saisons passées (une demi-heure environ). Certaines
   comptent dans le Score Pépite (`etl/load/avancees_score.py`).
5. Archivage des anciens fichiers bronze dans `_ARCHIVES_DOUBLONS/`, puis Silver,
   Public et Score Pépite.
6. Contrôle des données (`tools/controle_donnees.py`) : joueurs disparus d'un
   championnat, stats vides, valeurs impossibles. Chaque anomalie donne une
   ligne `[ATTENTION]` dans le journal, sans bloquer la mise à jour.
7. Images, puis Vues Gold.

Une collecte qui dépasse 90 minutes est arrêtée et la suite continue.

Si Sofascore ne répond pas, la base n'est pas modifiée. Si un championnat
revient avec nettement moins de joueurs que la veille, son fichier est mis de
côté (`TRONQUE_...`) et le précédent reste utilisé. Le résultat de chaque
passage est dans `logs/maj_quotidienne_*.log`.

Pour lancer un passage à la main : `python tools/maj_quotidienne.py`, ou
`python tools/maj_quotidienne.py --depuis silver` pour partir d'une étape.

Chaque été, ajouter la nouvelle saison dans `config/scraping_config.json` et
ses identifiants dans `SEASON_IDS` (`etl/extract/datafc_scraper_all.py`).

### Être prévenu quand elle échoue

Chaque jour vers midi, GitHub lit https://radarpepites.vercel.app/api/etat
(`.github/workflows/surveillance.yml`). Si les Scores n'ont pas été recalculés
depuis plus de 26 heures, PC éteint compris, ou si le site ne répond pas, il
ouvre une issue assignée au propriétaire du dépôt, que GitHub envoie par e-mail.
Elle se ferme seule quand la mise à jour aboutit de nouveau. Après 60 jours sans
aucun commit, GitHub suspend la vérification et propose par e-mail de la
réactiver.

### Lancer depuis le site

La page privée https://radarpepites.vercel.app/suivi montre le même schéma, avec
les mêmes boutons. Elle n'exécute rien elle-même : elle dépose une demande dans
la base, et le PC la lance dans la minute. À installer une seule fois :

```powershell
powershell -ExecutionPolicy Bypass -File tools\ecouter_site.ps1
```

Le programme `tools/ecouter_site.py` tourne alors sans fenêtre, tant que la
session est ouverte (`-Supprimer` pour l'arrêter). Il crée la table
`public.demandes_alimentation` à son premier démarrage. PC éteint : la demande
attend, 24 heures au plus. Une seule demande à la fois, et seulement parmi les
étapes connues. Journaux : `logs/ecouter_site.log` et `logs/depuis_site_*.log`.

### Limiter les droits du site sur la base

`python tools/role_site.py` crée le compte `site_radarpepites`, qui lit les
données et n'écrit que dans `public.demandes_alimentation`. Il met son adresse
dans le presse-papiers, à coller dans `DATABASE_URL` sur Vercel, puis à
redéployer. Le PC garde le compte propriétaire dans `config/.env`. En cas de
problème, remettre l'ancienne adresse dans Vercel. Relancer le script change le
mot de passe.

---

## 6. Problèmes connus

- **Un `[FAIL]` sur `keeper_adv` pendant FBref** : n'existe plus — ce type
  de stat n'était pas supporté par la bibliothèque `soccerdata` et a été
  retiré (voir commit `ae26543`). Si vous le revoyez, quelque chose a
  régressé.
- **Un bouton qui semble bloqué après une étape pourtant terminée dans les
  logs** : bug corrigé (connexion DB sans timeout, commits `ab9c72c` /
  `722315a`). Si ça se reproduit, c'est un nouvel incident réseau/Neon, pas
  le même bug.
- **Challenge Cloudflare qui traîne au démarrage de Sofascore** : normal,
  le navigateur résout le challenge une fois au lancement (quelques
  secondes à ~15s), puis enchaîne les requêtes sans le re-déclencher.
- **Clic sur ▶ sans effet visible (vue visuelle)** : deux bugs corrigés.
  (1) Les nœuds non-déplaçables n'étaient plus cliquables du tout après le
  passage à `@xyflow/react` v12 (celui-ci met `pointer-events: none` sur
  le nœud par défaut) — corrigé en forçant `pointer-events: auto` sur le
  nœud custom. (2) Les étapes dont le libellé contient « → »
  (« Bronze → Silver », « Silver → Public ») plantaient instantanément
  avec `UnicodeEncodeError` quand lancées depuis la vue visuelle : la
  console Windows par défaut (cp1252) ne sait pas encoder cette flèche
  quand le script tourne sans vrai terminal (cas d'un subprocess lancé
  par Node) — corrigé en forçant `sys.stdout`/`stderr` en UTF-8 dans
  `run_step_cli.py`. Le run plantait avant même d'écrire la ligne
  `pipeline_runs`, donc le bouton se contentait de revenir à son état
  initial sans aucune erreur visible — d'où l'impression de clic
  "inactif".
- **Bouton "Arrêter" bloqué indéfiniment après un restart du serveur dev**
  : corrigé — le suivi des process actifs est en mémoire (vidé à chaque
  restart de `npm run dev`), donc Stop ne retrouvait plus le process à
  tuer et abandonnait sans toucher la base. Stop nettoie maintenant
  toujours la ligne `pipeline_runs` correspondante même quand le process
  n'est plus trackable.
