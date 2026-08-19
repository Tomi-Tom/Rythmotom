# Rythmotom — la conception, et l'objection qu'elle lève

## 0. Pourquoi ce jeu avait été écarté, et ce qui a changé

`docs/recherche-jeux/rapport-09-arcade.md` range le jeu de rythme parmi les
familles **explorées puis écartées**, et l'argument est bon :

> Le patron est parfait (P1, réseau nul), mais **c'est le piège « corpus » du
> brief** — il faut de la musique, donc soit une licence, soit du CC hébergé
> (plusieurs dizaines de Mo), soit de la génération procédurale qui sonne mal.

Trois portes, trois impasses. La quatrième n'avait pas été vue, et c'est elle
qu'on prend : **une partition écrite à la main, jouée par un synthétiseur écrit
à la main.**

Ce n'est pas la troisième porte sous un autre nom. « Génération procédurale »
veut dire qu'un algorithme invente les notes, et il est vrai que cela sonne mal.
Ici l'algorithme n'invente rien : il *exécute*. Les notes sont composées, comme
elles le seraient dans un tracker ; le code ne fait que les faire sonner. C'est
la différence entre une machine qui écrit de la musique et un piano mécanique —
la démoscène tient des morceaux entiers dans quelques kilo-octets par ce moyen,
et personne ne les appelle procéduraux.

Le coût de réseau tombe à **zéro octet d'audio**. Les trois morceaux du jeu
pèsent ensemble moins qu'une seconde de MP3.

## 1. Ce que la synthèse ouvre, et qui décide du jeu

Une piste enregistrée est un bloc : elle se déroule que le joueur soit bon ou
mauvais. On mesure alors son adresse avec un compteur de points posé à côté de
la musique, et l'on tape en regardant un chiffre.

Quand c'est le code qui joue les notes, on peut faire la seule chose que
l'enregistrement interdit :

> **La mélodie n'existe que si vous la jouez.**

L'accompagnement — basse, batterie, nappe — tourne quoi qu'il arrive : c'est le
métronome du morceau, et il ne vous appartient pas. La ligne mélodique, elle,
est à vous. Une note frappée sonne. Une note ratée ne sonne pas : il y a un
**trou** dans la mélodie, à l'endroit exact où vous avez manqué.

Trois conséquences, et chacune remplace un morceau d'interface :

1. **On n'a pas besoin qu'on nous dise qu'on a raté.** On l'entend. Le compteur
   de combo devient un ornement, pas une information.
2. **La note sonne à l'instant du tap, pas à l'instant théorique.** C'est plus
   dur et c'est le fond du sujet : un joueur en retard s'entend traîner. Recaler
   la note sur la grille lui mentirait, et lui retirerait le seul retour qui
   apprend quelque chose.
3. **La difficulté n'est pas une densité de notes, c'est un partage.** Ce que le
   joueur ne prend pas, la machine le joue. La mélodie reste entière du début à
   la fin, quelle que soit la difficulté choisie — on ne joue pas une version
   appauvrie du morceau, on en tient une part plus ou moins grande. En facile,
   vous doublez la machine sur les temps forts ; en difficile, elle se tait et
   tout repose sur vous.

Ce troisième point est celui qui aurait été impossible autrement, et c'est aussi
celui qui rend le mode facile agréable plutôt qu'humiliant.

## 2. L'horloge, et pourquoi elle n'est pas celle de l'écran

Un jeu de rythme se juge en millisecondes. `requestAnimationFrame` bat à
l'écran, dérive, saute quand l'onglet passe à l'arrière-plan, et n'a aucun
rapport avec ce que les haut-parleurs sont en train de sortir.

> **`AudioContext.currentTime` est la seule horloge du jeu.** Le rendu la lit ;
> il ne la fabrique jamais.

Les sons sont **planifiés à l'avance** : un réveil toutes les 25 ms regarde les
120 ms à venir et programme tout ce qui y tombe. Web Audio place alors chaque
évènement à l'échantillon près, indépendamment de ce que fait le fil principal.
C'est le patron classique de l'ordonnanceur à anticipation, et il n'y a pas
d'alternative correcte.

Le jugement d'un tap se fait sur `currentTime` au moment de l'évènement, jamais
sur la position d'un objet à l'écran.

## 3. La calibration, qui n'est pas un réglage optionnel

Entre le doigt et le haut-parleur, il y a le navigateur, le système, et parfois
un casque Bluetooth qui ajoute deux cents millisecondes à lui seul. Sans
correction, le jeu est faux pour la moitié des joueurs, et ils croiront que
c'est eux.

Huit frappes sur un métronome, on prend la **médiane** des écarts — pas la
moyenne, qu'un seul tap distrait suffit à ruiner — et on la retranche de tous
les jugements suivants. Le réglage est retenu d'une partie à l'autre.

## 4. Le partage des rôles

`packages/engine` ne connaît ni le DOM ni Web Audio. Il contient la notation, la
gamme, les morceaux, le jugement, le score, la calibration, la répartition
joueur/machine et le défilement. Tout y est pur, donc tout y est testé sans
monter un navigateur.

`packages/client` fait sonner et fait voir : le synthétiseur, l'ordonnanceur, le
canvas, les entrées. Il ne décide de rien.

Il n'y a **pas de serveur**, et c'est le seul jeu du rack dans ce cas : rien à
partager, rien à arbitrer, aucune table à tenir vivante.

## 5. La notation

Une partition s'écrit à la main ou elle ne s'écrit pas. Le format est donc du
texte, lu par un analyseur qui, lui, est testé :

```
tempo 132, quatre-quatre, pas de double-croche

basse   | c2 . c2 . g1 . c2 .  | …
melodie | e4 g4 a4 . c5 . a4 g4 | …
batterie| k h s h k h s h       | …
```

`.` est un silence, `-` prolonge la note précédente, `c#4` monte d'un demi-ton,
`k s h` sont grosse caisse, caisse claire et charleston. Une ligne trop courte
se répète, une ligne trop longue est une erreur que l'analyseur signale par une
exception nommée — on ne compose pas correctement en devinant.

## 6. Le fond de l'écran est la sortie du synthétiseur

Un `AnalyserNode` branché sur la sortie générale dessine la forme d'onde
derrière la piste. Cela ne coûte rien, et cela dit exactement ce que le jeu
raconte : quand vous jouez, l'onde est pleine ; quand vous ratez, elle
s'affaisse. La mélodie devient une chose qu'on voit.

## 7. Le pouce, dès la première ligne

`docs/mobile.md` a été payé par les neuf jeux précédents ; ici, il est appliqué
avant qu'il y ait quoi que ce soit à corriger.

Quatre voies, quatre colonnes pleine hauteur : la cible n'est pas la note, c'est
**toute la colonne**. C'est la leçon de Bataillotom, où il n'y a pas de bouton
« taper » mais un feutre entier qui tape.

La ligne de frappe est dans le tiers bas — la zone du pouce — et les notes
descendent vers elle. Rien de touchable ne vit ailleurs pendant le morceau.
Retour haptique de 8 ms sur chaque frappe jugée, comme Bataillotom.
