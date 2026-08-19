/**
 * Klaxon — 128 à la noire, ré mineur.
 *
 * Le morceau du milieu. La mélodie garde la même grille du début à la fin —
 * `Dm – F – C – G` — mais elle serre : là où Veilleuse laissait un temps entier
 * entre deux notes, celle-ci glisse des doubles-croches dans les coins.
 *
 * Le refrain B monte jusqu'au ré du dessus et redescend d'un trait. C'est le
 * seul endroit du jeu où la main traverse les quatre voies en quatre pas, et
 * c'est fait exprès : à cette vitesse-là, on ne peut plus lire chaque note
 * séparément, il faut avoir entendu la phrase.
 */

import { composer, fois, suite } from '../atelier.js';
import { TIMBRE } from '../partition.js';

const VIDE = '.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .';

const MELODIE_A = suite(
  'd5 .  f5 .  a5 .  f5 .  d5 .  e5 f5 e5 .  d5 . ',
  'c5 .  f5 .  a5 -  -  .  f5 .  a5 .  c6 .  a5 . ',
  'g5 .  e5 .  c5 .  e5 .  g5 .  a5 g5 e5 .  c5 . ',
  'd5 .  g5 .  b5 .  a5 .  g5 -  -  -  .  .  .  . ',
);

const MELODIE_B = suite(
  'd5 e5 f5 .  a5 .  f5 e5 d5 .  f5 .  a5 .  d6 . ',
  'c6 .  a5 .  f5 .  a5 c6 a5 .  f5 .  c5 .  .  . ',
  'e5 .  g5 .  c6 .  g5 e5 c5 .  e5 .  g5 .  c6 . ',
  'b5 .  a5 .  g5 .  d5 .  g5 -  -  -  -  -  -  - ',
);

// La basse ne se contente plus de marquer les temps : elle pousse en croches et
// monte à la quinte au troisième, ce qui donne l'élan que la mélodie n'a pas à
// fabriquer elle-même.
const BASSE = suite(
  'd2 .  d2 .  d2 .  a2 .  d2 .  d2 .  f2 .  a2 . ',
  'f2 .  f2 .  f2 .  c3 .  f2 .  f2 .  a2 .  c3 . ',
  'c2 .  c2 .  c2 .  g2 .  c2 .  c2 .  e2 .  g2 . ',
  'g2 .  g2 .  g2 .  d3 .  g2 .  g2 .  b2 .  d3 . ',
);

const NAPPE = suite(
  'f4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'a4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'e4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'b4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
);

const CHARLEY = 'h  .  h  .  h  .  h  .  h  .  h  .  h  .  h  . ';
// La double grosse caisse du troisième temps est ce qui distingue ce morceau à
// l'oreille dès la première mesure.
const BATTERIE = 'kh .  h  .  sh .  h  .  kh .  h  k  sh .  h  . ';

export const KLAXON = composer({
  id: 'klaxon',
  titre: 'Klaxon',
  sousTitre: 'ré mineur · 128',
  tempoBpm: 128,
  pasParTemps: 4,
  tempsParMesure: 4,
  couleur: '#ffb43c',
  melodie: {
    timbre: TIMBRE.PULSE,
    volume: 0.9,
    source: suite(
      fois(4, VIDE),
      MELODIE_A, MELODIE_A, MELODIE_B, MELODIE_A, MELODIE_B, MELODIE_A,
    ),
  },
  accompagnement: [
    { timbre: TIMBRE.SCIE, volume: 0.52, source: fois(7, BASSE) },
    { timbre: TIMBRE.TRIANGLE, volume: 0.24, source: fois(7, NAPPE) },
  ],
  batterie: suite(fois(4, CHARLEY), fois(24, BATTERIE)),
});
