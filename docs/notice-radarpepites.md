# RadarPépites — Notice d'utilisation

Site : **https://radarpepites.vercel.app**

RadarPépites analyse les joueurs U23 (moins de 23 ans) de 10 championnats
européens et calcule pour chacun un **Score Pépite** — une note unique qui
permet de comparer des joueurs à des postes différents et dans des ligues de
niveaux différents.

---

## 1. Prise en main

### Menu

En haut de page (et en bas de l'écran sur mobile), trois entrées :
**Découvrir**, **Recruter** et **Comparer**. Le champ de recherche de
l'en-tête trouve un joueur ou un club depuis n'importe quelle page
(2 lettres minimum).

### Langue et thème

À droite de l'en-tête :
- **FR / EN / ES** : langue de l'interface. Une partie du jargon foot (xG,
  Key Passes...) reste identique dans les 3 langues, volontairement.
- **Soleil / lune** : thème clair (par défaut) ou sombre.

Les deux choix sont mémorisés dans un cookie.

---

## 2. Les pages

### Découvrir (`/`)

Filtres en haut de page : saison, âge maximum, championnat, nationalité,
minutes minimum. Ils s'appliquent à toute la page.

- **Onze type U23** : le meilleur Score Pépite à chaque poste, avec les
  remplaçants.
- **Pépites à moins de 10 M€** et lien vers la recherche correspondante.
- **En forte progression** : plus forte hausse du Score Pépite sur trois
  saisons au plus.
- **Les meilleurs par catégorie** : buteurs, passeurs, dribbleurs, créateurs,
  défenseurs, gardiens.
- **Pépites sous-cotées** : score dans le top 20 % de la sélection mais temps
  de jeu sous la médiane.
- **La meilleure pépite de chaque championnat**.

### Recruter (`/recherche`)

Recherche multicritère, joueurs de champ ou gardiens : poste, championnat,
saison, âge, valeur marchande, minutes, Score Pépite, taille, pied,
nationalité et stats minimales. Les résultats s'affichent en tableau ou en
graphique (300 joueurs au plus).

- Dans les tableaux, plus le **vert** est soutenu, plus le joueur est proche du
  meilleur à son poste cette saison. Rien sous la moitié du classement.
- Un chiffre par 90 minutes ne veut rien dire sur un temps de jeu trop court
  (1 but en 6 minutes = 15 buts/90). Dès qu'une stat sert à filtrer, trier ou
  tracer le graphique, seuls comptent les joueurs à 450 minutes ou plus (270
  pour un gardien), sauf si « Minutes min. » est rempli.

- La valeur marchande est la **dernière connue**, pas celle de la saison
  choisie. Fixer un minimum ou un maximum écarte les joueurs sans valeur.
- « Enregistrer la recherche » la garde dans le navigateur utilisé, sans
  compte.
- « Copier le lien » donne une adresse qui rouvre la même recherche.
- « Exporter en CSV » télécharge les résultats (3 000 lignes au plus).

### Fiche joueur ou gardien (`/radar-joueur`, `/radar-gk`)

On y arrive en cliquant sur un nom. Trois onglets :
- **Profil** : chiffres clés du poste, radar comparé à la moyenne du poste,
  points forts et points faibles. Ces derniers ne portent que sur les stats
  utiles au poste (`STATS_POSTE` dans `web-next/lib/charts-config.ts`) et la
  rubrique disparaît quand il n'y en a aucun.
- **Progression** : évolution saison par saison, en courbe ou en barres, avec
  le tableau détaillé.
- **Profils similaires** (ou autres gardiens).

### Comparer (`/comparaison`, `/comparaison-gk`)

Deux ou trois joueurs, ou le même joueur sur plusieurs saisons : radars
superposés et tableau des valeurs. Pour les joueurs de champ, on choisit les
stats à comparer (4 à 8).

### Animations

Discrètes et liées à un geste : appui sur un bouton, onglet actif qui glisse,
lignes du tableau qui rejoignent leur place après un tri, nombres qui défilent
quand on change de saison. Une recherche enregistrée puis retirée peut être
annulée pendant 7 secondes. Tout s'arrête si « réduire les animations » est
activé dans le système. Code : `components/ui/` (`Onglets`, `Glissement`,
`ListeAnimee`, `Compteur`) et la section « Mouvement » de `globals.css`.

### Anciennes adresses

`/championnats`, `/explorer`, `/classement-gk`, `/progression` et
`/progression-gk` renvoient vers la page qui les remplace. Les anciens liens
restent donc valables.

---

## 3. Comprendre le Score Pépite

Un joueur n'obtient un Score Pépite pour une saison donnée **qu'à partir de
450 minutes jouées** (270 minutes pour un gardien). En dessous, pas assez de
matchs pour un score fiable — le joueur reste invisible dans les classements
tant qu'il n'a pas atteint ce seuil, même s'il apparaît déjà dans les listes
Radar/Comparaison/Progression (ces pages-là n'ont pas besoin d'un score).

Une fois le seuil franchi, le score combine :
- des **percentiles par poste et par saison** (chaque stat comparée aux
  autres joueurs du même poste, pas à tout le monde),
- une **pondération propre à chaque poste** (un latéral et un attaquant ne
  sont pas jugés sur les mêmes critères),
- une **correction par niveau de ligue**.

Un joueur transféré en cours de saison a **un seul score**, calculé sur ses
minutes et ses stats de tous ses clubs. Il est classé avec le club où il a le
plus joué ; sa fiche affiche tous ses clubs.

Plus de détail technique dans `etl/load/gold_builder.py`.

---

## 4. Problème connu

Les logos clubs/ligues et photos joueurs sont hébergés directement en base
(`public.media_assets`) — pas de dépendance à un service externe au moment
où vous consultez le site. S'il manque un logo ou une photo, c'est que
Sofascore n'en fournit tout simplement pas pour cette entité (pas une panne
du site).

## Page privée : suivi des mises à jour

`/suivi` montre l'état des alimentations et permet de les lancer sur le PC (voir
`docs/notice-pipeline.md`, section 5). Elle demande le mot
de passe de la variable d'environnement `SUIVI_MOT_DE_PASSE` (Vercel, 16
caractères au moins). Sans cette variable, la page reste fermée. Un changement de
la variable ne prend effet qu'au déploiement suivant, et oblige chaque appareil
à saisir le nouveau mot de passe.
