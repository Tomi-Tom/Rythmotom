# Rythmotom

> L'accompagnement tourne tout seul. **La mélodie n'existe que si vous la jouez.**

Un jeu de rythme en navigateur, solo, sans serveur — et **sans un octet
d'audio** : les trois morceaux sont composés à la main dans une notation
textuelle et joués par un synthétiseur écrit pour l'occasion.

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

Au clavier : <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd>, ou les
flèches. Au doigt : **toute la colonne répond** — il n'y a rien à viser, on
frappe *quand*, pas *où*.

Commencez par **régler la latence**. Entre le doigt et le haut-parleur il y a le
navigateur, le système, et parfois un casque sans fil qui ajoute deux cents
millisecondes à lui seul. Sans ce réglage le jeu est faux, et l'on croit que
c'est soi.

## Les morceaux

| Morceau | Tempo | Mode | Ce qu'il demande |
|---|---|---|---|
| **Veilleuse** | 96 | la mineur | la régularité — on devine la note suivante |
| **Klaxon** | 128 | ré mineur | la vitesse, et des doubles-croches dans les coins |
| **Orage sec** | 152 | mi phrygien | d'anticiper une phrase qu'on ne devine pas |

147 secondes de musique, **0 octet** livré. C'est vérifié à chaque `npm run
check`, pas seulement affirmé.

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
