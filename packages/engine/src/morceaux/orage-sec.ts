/**
 * Orage sec — 152 à la noire, mi phrygien.
 *
 * Le morceau difficile. Deux choses le durcissent, et aucune des deux n'est
 * « plus de notes au hasard ».
 *
 * La première est la vitesse : à 152, une double-croche dure 98 ms, c'est-à-dire
 * moins qu'une fenêtre de jugement complète. On ne peut plus corriger sa frappe
 * en route, il faut la lancer juste.
 *
 * La seconde est le mode. `Em – F – G – F` en phrygien met un fa naturel juste
 * au-dessus du mi, et cette seconde mineure est la note que l'oreille
 * n'anticipe pas : on la croit une octave plus loin qu'elle n'est. Les voies
 * étant rangées par hauteur, la main part au mauvais endroit — et c'est la
 * seule difficulté du jeu qui vienne de la musique elle-même plutôt que du
 * chronomètre.
 */

import { composer, fois, suite } from '../atelier.js';
import { TIMBRE } from '../partition.js';

const VIDE = '.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .';

const MELODIE_A = suite(
  'e5 .  g5 e5 b5 .  g5 .  e5 f5 g5 .  b5 .  e6 . ',
  'c6 .  a5 .  f5 .  a5 c6 f6 .  c6 .  a5 .  f5 . ',
  'g5 .  b5 d6 g6 .  d6 .  b5 .  g5 .  d5 .  g5 . ',
  'f5 .  a5 .  c6 .  a5 f5 e5 -  -  -  -  -  -  - ',
);

// Le refrain ne descend jamais : chaque mesure repart plus haut que la
// précédente n'a fini, et la dernière retombe d'un coup sur le ré.
const MELODIE_B = suite(
  'b5 .  e6 .  b5 .  g5 .  e5 .  g5 b5 e6 .  b5 . ',
  'a5 .  f6 .  c6 .  a5 .  f5 .  a5 c6 f6 .  c6 . ',
  'b5 .  g6 .  d6 .  b5 .  g5 .  b5 d6 g6 .  d6 . ',
  'c6 .  a5 .  f5 .  e5 .  f5 .  e5 .  d5 -  -  - ',
);

// La basse martèle la fondamentale en doubles et ne monte qu'une fois par
// mesure : c'est elle qui tient le tempo quand la mélodie s'emballe.
const BASSE = suite(
  'e2 .  e2 e2 .  e2 .  e2 b2 .  e2 .  e2 e2 .  e2',
  'f2 .  f2 f2 .  f2 .  f2 c3 .  f2 .  f2 f2 .  f2',
  'g2 .  g2 g2 .  g2 .  g2 d3 .  g2 .  g2 g2 .  g2',
  'f2 .  f2 f2 .  f2 .  f2 c3 .  f2 .  f2 f2 .  f2',
);

const NAPPE = suite(
  'g4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'a4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'b4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'a4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
);

const CHARLEY = 'h  .  h  .  h  .  h  .  h  .  h  .  h  .  h  . ';
const BATTERIE = 'kh .  h  k  sh .  h  .  kh .  h  k  sh .  h  h ';

export const ORAGE_SEC = composer({
  id: 'orage-sec',
  titre: 'Orage sec',
  sousTitre: 'mi phrygien · 152',
  tempoBpm: 152,
  pasParTemps: 4,
  tempsParMesure: 4,
  couleur: '#ff5d7e',
  melodie: {
    timbre: TIMBRE.PULSE,
    volume: 0.9,
    source: suite(
      fois(4, VIDE),
      MELODIE_A, MELODIE_A, MELODIE_B, MELODIE_A, MELODIE_B, MELODIE_B,
    ),
  },
  accompagnement: [
    { timbre: TIMBRE.SCIE, volume: 0.55, source: fois(7, BASSE) },
    { timbre: TIMBRE.TRIANGLE, volume: 0.22, source: fois(7, NAPPE) },
  ],
  batterie: suite(fois(4, CHARLEY), fois(24, BATTERIE)),
});
