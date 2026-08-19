/**
 * Veilleuse — 96 à la noire, la mineur.
 *
 * Le morceau d'entrée. Sa mélodie est en noires et en croches, jamais plus
 * rapide, et elle tourne sur quatre accords qui reviennent : on l'a en tête à la
 * deuxième écoute, donc on la joue à la troisième.
 *
 * La grille est `Am – F – C – G`. Elle est usée jusqu'à la corde, et c'est
 * exactement ce qu'on veut ici : le joueur qui découvre le jeu doit pouvoir
 * deviner la note suivante, sans quoi il lit l'écran au lieu d'écouter — et
 * lire l'écran est précisément ce que ce jeu essaie de ne pas être.
 *
 * Les quatre premières mesures sont une introduction sans mélodie : le temps de
 * poser le tempo avant de demander quoi que ce soit.
 */

import { composer, fois, suite } from '../atelier.js';
import { TIMBRE } from '../partition.js';

const VIDE = '.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .';

// ─── La mélodie ─────────────────────────────────────────────────────────────
// Elle descend puis remonte : la phrase A finit sur le sol, qui appelle le la
// du retour, et c'est ce qui donne envie de reboucler.
const MELODIE_A = suite(
  'e5 .  c5 .  a4 .  c5 .  e5 .  .  .  d5 .  c5 . ',
  'a4 .  .  .  c5 .  f5 .  e5 .  c5 .  a4 -  -  - ',
  'g4 .  c5 .  e5 .  g5 .  e5 .  c5 .  g4 .  .  . ',
  'd5 .  b4 .  g4 .  b4 .  d5 -  -  -  .  .  .  . ',
);

// La phrase B monte d'une octave et tient ses fins : c'est le refrain, et il se
// reconnaît à ce que la main y bouge plus loin.
const MELODIE_B = suite(
  'c5 .  e5 .  a5 .  g5 .  e5 .  .  .  c5 .  .  . ',
  'f5 .  a5 .  c6 .  a5 .  f5 -  -  -  .  .  .  . ',
  'e5 .  g5 .  c6 .  b5 .  g5 .  e5 .  c5 .  .  . ',
  'd5 .  f5 .  b5 .  a5 .  g5 -  -  -  -  -  -  - ',
);

// ─── L'accompagnement ───────────────────────────────────────────────────────
// La basse marque le premier et le troisième temps, et pose la quinte au
// deuxième : c'est ce qui fait entendre l'accord sans jouer d'accord.
const BASSE = suite(
  'a2 .  .  .  a2 .  .  .  e2 .  .  .  a2 .  .  . ',
  'f2 .  .  .  f2 .  .  .  c3 .  .  .  f2 .  .  . ',
  'c3 .  .  .  c3 .  .  .  g2 .  .  .  c3 .  .  . ',
  'g2 .  .  .  g2 .  .  .  d3 .  .  .  g2 .  .  . ',
);

// La nappe tient la tierce de chaque accord, une note par mesure. C'est le seul
// endroit du morceau où l'on entend la couleur majeure ou mineure.
const NAPPE = suite(
  'c4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'a3 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'e4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'b3 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
);

const CHARLEY = 'h  .  .  .  h  .  .  .  h  .  .  .  h  .  .  . ';
const BATTERIE = 'kh .  .  .  h  .  .  .  sh .  .  .  h  .  .  . ';

export const VEILLEUSE = composer({
  id: 'veilleuse',
  titre: 'Veilleuse',
  sousTitre: 'la mineur · 96',
  tempoBpm: 96,
  pasParTemps: 4,
  tempsParMesure: 4,
  couleur: '#6fd3ff',
  melodie: {
    timbre: TIMBRE.PULSE,
    volume: 0.9,
    source: suite(fois(4, VIDE), MELODIE_A, MELODIE_A, MELODIE_B, MELODIE_A),
  },
  accompagnement: [
    { timbre: TIMBRE.SCIE, volume: 0.5, source: fois(5, BASSE) },
    { timbre: TIMBRE.TRIANGLE, volume: 0.28, source: fois(5, NAPPE) },
  ],
  batterie: suite(fois(4, CHARLEY), fois(16, BATTERIE)),
});
