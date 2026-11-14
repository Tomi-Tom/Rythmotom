# Rythmotom

> L'accompagnement tourne tout seul. **La mélodie n'existe que si vous la jouez.**

Un jeu de rythme en navigateur, solo, sans serveur. Deux répertoires qui ne se
jouent pas pareil : **trente-sept bandes** enregistrées dont la carte est analysée
hors ligne.

C'est cette contrainte qui donne au jeu sa mécanique. Quand c'est le code qui
joue les notes, on peut faire la seule chose qu'une piste enregistrée interdit :
**une note ratée ne sonne pas**. Il reste un trou dans la mélodie, à l'endroit
exact où vous avez manqué — et l'on n'a plus besoin d'un compteur pour savoir
qu'on est mauvais, on l'entend.

Trois conséquences en découlent, et elles sont détaillées dans
[`docs/conception.md`](docs/conception.md) :

- la note sonne **à l'instant du tap**, jamais recalée sur la grille : un joueur
  en retard s'entend traîner ;
- la difficulté n'est pas une densité mais un **partage** — ce que vous ne
  prenez pas, la machine le joue, donc la mélodie reste entière en facile
  comme en difficile ;
- le fond de l'écran est la **sortie réelle du synthétiseur**, lue sur un
  analyseur : quand vous jouez, l'onde est pleine ; quand vous ratez, elle
  s'affaisse.

## Jouer

En ligne : **https://rythmotom.tombp.fr**. Ce qui est publié n'est que le
catalogue libre — les trente-sept bandes en CC0 et CC-BY, et les quatre
partitions synthétisées. La musique déposée dans `_AUDIO/` et les cartes
fabriquées dans `_local/` ne quittent jamais la machine : les deux dossiers sont
ignorés par git, et le rayon « 持ち込み » analyse un fichier sur l'appareil du
joueur sans l'envoyer nulle part.

Un script le vérifie plutôt que de l'affirmer :
`node scripts/check-purete-depot.mjs`. L'affirmation a été fausse
pendant trois commits sans que rien ne le dise — c'est exactement ce
qu'une phrase de README ne peut pas garder toute seule.

Au clavier : <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd>, ou les
flèches. Au doigt : **toute la colonne répond** — il n'y a rien à viser, on
frappe *quand*, pas *où*.

Les notes longues se **tiennent**. Sur les partitions, la note sonne tant que le
doigt reste posé et se coupe net s'il se lève : lâcher trop tôt fait un trou au
milieu de la phrase. La fenêtre de relâchement est plus large que celle de
frappe, parce que relâcher est un geste passif — la main le fait toujours un peu
avant que l'esprit ne le décide.

Commencez par **régler la latence**. Entre le doigt et le haut-parleur il y a le
navigateur, le système, et parfois un casque sans fil qui ajoute deux cents
millisecondes à lui seul. Sans ce réglage le jeu est faux, et l'on croit que
c'est soi.

## Deux répertoires, deux règles

**Générateur interne** — quatre partitions écrites à la main et jouées par le
synthétiseur. La mélodie est à vous ; une note ratée ne sonne pas.

| Morceau | Tempo | Mode | Ce qu'il demande |
|---|---|---|---|
| **Veilleuse** | 96 | la mineur | la régularité — on devine la note suivante |
| **Klaxon** | 128 | ré mineur | la vitesse, et des doubles-croches dans les coins |
| **Poupée de données** | 145 | do majeur | une **voix chantée**, faite de formants |
| **Orage sec** | 152 | mi phrygien | d'anticiper une phrase qu'on ne devine pas |

193 secondes de musique, **0 octet** livré. Vérifié à chaque `npm run check`.

**Bandes** — trente-sept enregistrements de 89 à 230 battements, tous CC0 ou
CC BY 4.0, le socle venant des deux recueils que
[Tricks & Traps](https://opengameart.org) a publiés pour cet usage exact. On ne peut pas retirer une ligne d'un mixage, alors la règle
change : **rater assourdit la musique**. Un passe-bas se ferme, le son recule,
tout revient en un tiers de seconde. Même idée, seul moyen disponible.

Le répertoire des bornes japonaises — maimai, CHUNITHM — n'y est pas et n'y sera
pas : ces morceaux appartiennent à Sega et à Konami, et cette page est publique.
Qui veut les jouer les **apporte** : le rayon « 持ち込み » analyse les fichiers sur
l'appareil du joueur, dans un fil séparé, sans jamais les envoyer nulle part.

Ils y **restent** : fichier et carte sont rangés dans l'IndexedDB du navigateur,
donc sur la machine et nulle part ailleurs. Au deuxième lancement le morceau
démarre sans analyse, comme une bande du catalogue — on ne paie les huit
secondes qu'une fois. C'est ce qui fait la différence entre essayer un morceau
et se constituer un répertoire.

En développement, sur la machine de l'auteur, on peut aller plus loin : un index
d'appariement (`packages/client/public/appariement/`, ignoré par git) fabriqué
hors ligne par `scripts/cartes-appariees.mjs` permet de reconnaître un fichier
apporté à l'empreinte de son nom et à sa durée, et de reprendre sa carte au lieu
de l'analyser. **Cet index n'est pas livré** : sur le site en ligne, tout fichier
apporté est analysé, et le jeu ne demande même pas l'index (ni le répertoire
personnel de `cartes-locales/`) en dehors du serveur de développement.

C'est dans `packages/engine/src/appariement.ts` (la reconnaissance, testée en
Node) et `packages/client/src/lib/appariement.ts` (la recherche). Rien ne dépend
de l'appariement : ce qu'il ne reconnaît pas est analysé comme avant.

Leur carte de notes n'est pas écrite mais **analysée** : `scripts/analyser.mjs`
cherche les attaques par flux spectral, cale une grille, et range la voie selon
la brillance du son — grosse caisse à gauche, cymbale à droite.

```sh
node scripts/extraire.mjs <source> <bpm> <sortie.m4a>   # cent secondes, coupées sur huit mesures
node scripts/analyser.mjs <audio.m4a> <bpm> <id> "<titre>"
node scripts/refaire-cartes.mjs                         # tout le catalogue, après un changement de réglage
node scripts/niveaux.mjs                                # les chiffres affichés au menu
node scripts/cartes-appariees.mjs                       # les cartes de _local/ pour le paquet livré
```

Le dernier tourne tout seul dans `npm run build` : il n'y a rien à penser après
avoir ajouté de la musique dans `_AUDIO/` et relancé `cartes-locales.mjs`.

Cinq choses apprises en l'écrivant :

- **le tempo déclaré peut être faux.** Le catalogue annonce 142 pour un morceau
  qui est à 143, et ce point d'écart décale la grille d'une double-croche en
  trente secondes — 68 % d'accord au lieu de 99,8 %. Le script cherche le tempo
  au lieu de le croire ;
- **le seuil glissant seul ne suffit pas.** Dans un silence la médiane locale
  vaut zéro ; dans un son continu le bruit d'analyse crée des maxima réguliers,
  et une note tenue devenait treize attaques ;
- **un plafond de densité est un compresseur.** La première version limitait à un
  nombre fixe de notes par seconde, partout dans le morceau : le drop de *Zen
  Devils*, qui offre 7,8 attaques par seconde, sortait à 5,0 comme l'intro. Le
  plafond suit maintenant l'intensité locale, et la carte respire avec la
  musique ;
- **un morceau ternaire ne se signale pas.** *The Lab* donnait 72 % d'accord sur
  une grille à quatre et 97 % sur une grille à trois : ses croches sont des
  triolets. Rien ne le disait — le morceau s'analysait simplement mal. Les deux
  grilles sont essayées ;
- **100 % d'accord ne veut pas dire que la grille est juste.** Sur un morceau à
  128 dont les attaques tombent aux croches, une grille à 96 affiche elle aussi
  100 % : un offset de 39 ms les place à mi-chemin entre deux pas, donc sous la
  tolérance des deux côtés. Toutes les attaques sont « sur la grille » et aucune
  n'est sur un pas. C'est l'écart moyen, et non le compte, qui le dit.

## Écrire ses propres cartes

L'analyse produit des cartes correctes et jamais des cartes *voulues* : une
machine ne sait pas qu'un passage mérite d'être vide, ni qu'un accent doit
tomber à contretemps parce que c'est la blague du morceau.

L'**éditeur** s'ouvre depuis l'accueil, sur n'importe quelle bande — du
catalogue ou apportée. Il part de la carte analysée, jamais d'une grille vide,
et ce qu'il exporte porte `ecrite: true` : le jeu joue alors le fichier **tel
quel**, sans rien retailler. Le format, les gestes et la marche à suivre pour
intégrer une carte au dépôt sont dans [`docs/cartes.md`](docs/cartes.md).

## La voix

« Poupée de données » est chantée. Une voyelle n'est pas une hauteur, c'est un
**filtre** : une dent de scie passée dans trois passe-bande placés sur les
formants de la bouche, plus un vibrato qui s'installe. C'est le principe de tous
les chanteurs virtuels — les vrais y ajoutent les consonnes et les transitions,
qui sont un autre métier.

Elle est là parce que c'est la seule voix qu'on puisse mettre dans un jeu publié
sans poser de question de droits. Et elle dit mieux que tout le reste ce que ce
jeu est : **c'est vous qui la faites chanter**.

## Le dépôt

```
packages/engine   notation, gamme, morceaux, jugement, score, calibration
                  — pur, sans DOM ni Web Audio, donc testable en Node
packages/client   synthétiseur, ordonnanceur, canvas, écrans
scripts/          les vérifications propres au projet
```

```sh
npm install
npm run dev      # http://localhost:5181
npm run check    # types, pureté, horloge, tests, build, poids
```

Trois vérifications méritent leur nom :

- `check:purete` — le moteur ne connaît ni `window`, ni `AudioContext`, ni
  `Math.random`. C'est ce qui permet de tester la notation et le jugement sans
  navigateur, et cela se perd toujours de la même façon : quelqu'un a besoin
  d'une seule petite chose ;
- `check:horloge` — **une seule horloge fait autorité, celle du son.** Juger une
  frappe sur `performance.now()` rend le jeu faux chez tous ceux dont la carte
  son a du retard, sans qu'un seul test échoue ;
- `check:morceaux` — le répertoire depuis le paquet construit, et le poids
  réellement livré.

## La notation

Une partition s'écrit à la main, ou elle ne s'écrit pas :

```
'e5 .  c5 .  a4 .  c5 .  | a4 .  .  .  c5 .  f5 . '
```

`.` est un silence, `-` prolonge la note précédente, `k s h o` sont les pièces
de batterie. **Chaque barre de mesure est vérifiée** : une croche oubliée décale
tout ce qui suit, et sans ce contrôle on la cherche à l'oreille pendant une
heure. L'analyseur, lui, donne le numéro de la mesure et le compte attendu.
