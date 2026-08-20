# Les cartes de notes

Une carte dit **quoi frapper et quand**. C'est un fichier JSON, un par morceau,
rangé dans `packages/client/public/cartes/<id>.json` et servi tel quel — il ne
passe jamais par le paquet du premier écran.

Il en existe deux sortes, et la différence a une conséquence directe sur le jeu.

## Mesurée, ou écrite

Une carte **mesurée** est produite par `scripts/analyser.mjs` à partir du
signal : flux spectral, calage de grille, quantification. C'est une **réserve**,
pas une carte de jeu. Au lancement, `repartirPiste` y taille selon la difficulté
choisie — il sélectionne les notes, pose les figures, ajoute les doubles, décide
des tenues. Deux difficultés donnent deux cartes différentes à partir du même
fichier.

Une carte **écrite** porte `"ecrite": true`. Quelqu'un a posé ces notes-là, à
cet endroit-là, et le jeu la joue **telle quelle** : ni sculpture, ni figures,
ni doubles ajoutées, ni tenues recalculées. La difficulté demandée à l'accueil
est ignorée — la carte *est* sa difficulté, et elle le déclare.

Sans ce marqueur, une carte écrite à la main serait retaillée par la machine au
premier lancement, et le travail perdu sans que rien ne le signale.

## Le format

```json
{
  "id": "zen-devils",
  "titre": "Zen Devils",
  "tempoBpm": 205,
  "subdivision": 4,
  "offset": 0.137,
  "duree": 93.7,
  "ecrite": true,
  "difficulte": "difficile",
  "notes": [
    { "i": 0.137, "p": 0, "v": 1, "force": 1 },
    { "i": 0.283, "p": 2, "v": 3, "f": 0.722, "force": 1 }
  ]
}
```

| Champ | Sens |
|---|---|
| `id` | Nom du fichier audio dans `public/musique/<id>.m4a` |
| `titre` | Facultatif, pour quand la carte voyage seule |
| `tempoBpm` | Le tempo **mesuré**, pas celui annoncé par le catalogue |
| `subdivision` | Cases par temps : `4` pour du binaire, `3` pour du shuffle |
| `offset` | Secondes avant le premier temps |
| `duree` | Durée du fichier audio, en secondes |
| `accord` | Part des attaques tombant sur la grille. Écrit par l'analyse seulement |
| `ecrite` | `true` si un humain a posé les notes — voir plus haut |
| `difficulte` | `facile`, `normal` ou `difficile`. N'a de sens qu'avec `ecrite` |

Et pour chaque note :

| Champ | Sens |
|---|---|
| `i` | Instant en secondes depuis le début du fichier |
| `p` | Position sur la grille, en subdivisions depuis le premier temps |
| `v` | Voie, de `0` (grave, à gauche) à `3` |
| `f` | Fin d'une tenue, en secondes. **Absent** pour une frappe simple |
| `force` | De 0 à 1. Sert à choisir quoi garder — sans effet sur une carte écrite |

Les clés font une lettre parce qu'une carte dense compte sept cents notes :
écrire `instant` plutôt que `i` ajoute cinq kilo-octets par fichier, pour une
lisibilité dont personne ne profite — ces fichiers se lisent avec l'éditeur.

**Deux notes du même `p` sur deux `v` différentes font une double.** C'est
exactement ainsi que le jeu les traite, et l'écran les relie d'une barre.

`lireCarteJSON` refuse un fichier dont le tempo est nul, dont une note sort des
quatre voies, ou dont une tenue finit avant de commencer. Ce n'est pas de la
politesse : sans ces contrôles, une carte fautive ne provoque aucune erreur —
elle donne un morceau qui ne se joue pas, sans dire pourquoi.

## Écrire une carte

L'éditeur s'ouvre depuis l'accueil, bouton **Écrire la carte**, sur n'importe
quelle bande — celles du catalogue comme celles qu'on a apportées.

Il part de la carte **analysée**, jamais d'une grille vide. Écrire sept cents
notes à la main est un travail de plusieurs heures ; en déplacer trente est
l'affaire de dix minutes, et c'est là que se gagne la différence entre une carte
de machine et une carte tenue.

- toucher une case pose ou retire une note ;
- glisser depuis une note la **tient** ;
- deux notes sur le même pas font une **double** ;
- glisser ailleurs parcourt le morceau, la molette aussi ;
- <kbd>espace</kbd> écoute, <kbd>Ctrl</kbd>+<kbd>Z</kbd> annule.

Le zoom d'ouverture s'adapte au tempo : un réglage fixe entasse les pas d'un
morceau à 205 sur treize pixels, et la carte est illisible avant qu'on ait
touché quoi que ce soit.

**Exporter** télécharge `<id>-<difficulte>.json`.

## Intégrer une carte au dépôt

1. Poser le fichier dans `packages/client/public/cartes/`, nommé `<id>.json`
   où `<id>` correspond au fichier audio de `public/musique/`.
2. Vérifier que l'étiquette du morceau existe dans
   `packages/client/src/pistes/index.ts` — c'est elle qui le fait apparaître au
   menu, avec son titre, sa couleur et sa licence.
3. Lancer `node scripts/niveaux.mjs` : les niveaux affichés au menu sont
   précalculés, parce que les cartes vivent hors du paquet et qu'on ne va pas
   télécharger six cents kilo-octets pour afficher des chiffres.
4. `npm run check`.

**Attention à `refaire-cartes.mjs`** : il réanalyse tout le catalogue depuis
l'audio et **écrase** les cartes existantes, écrites comprises. Ne le lancer que
sur les morceaux qu'on veut réanalyser, en les nommant :

```sh
node scripts/refaire-cartes.mjs zen-devils psychic
```
