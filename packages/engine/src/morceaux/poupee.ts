/**
 * Poupée de données — 145 à la noire, do majeur.
 *
 * Le morceau chanté. La mélodie est portée par une voix de synthèse faite de
 * formants, et non par un carré — ce qui veut dire que **le joueur fait
 * chanter quelqu'un**. Une note manquée n'est plus un trou dans une ligne de
 * synthétiseur : c'est une syllabe qui n'est pas sortie, et cela s'entend
 * autrement.
 *
 * ─── POURQUOI CE STYLE-LÀ ───────────────────────────────────────────────────
 *
 * Do majeur, tempo rapide, phrases de quatre mesures qui montent puis
 * retombent, et une grille qui tourne sans surprise : c'est la grammaire de la
 * pop japonaise à voix synthétique, celle des chanteurs virtuels. On l'imite
 * ici avec les moyens du bord — trois filtres et un vibrato — et l'exercice est
 * honnête : personne ne confondra, mais l'oreille reconnaît immédiatement
 * l'intention.
 *
 * ─── LES VOYELLES ───────────────────────────────────────────────────────────
 *
 * Pas de paroles : des voyelles, tirées en boucle sur la suite déclarée plus
 * bas. Faire prononcer un texte demanderait des consonnes, donc des
 * transitions, donc un autre projet. Cinq voyelles qui tournent suffisent à ce
 * que la ligne ne sonne pas comme une sirène.
 */

import { composer, fois, suite } from '../atelier.js';
import { TIMBRE } from '../partition.js';

const VIDE = '.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .';

// La grille : C – G – Am – F, celle de la moitié des chansons du monde. Ici
// c'est un choix et non une paresse — on doit pouvoir chanter par-dessus dès la
// deuxième écoute, sans quoi la voix ne sert à rien.
const COUPLET = suite(
  'g4 .  a4 .  c5 .  a4 .  g4 .  e4 .  g4 -  -  . ',
  'd5 .  b4 .  d5 .  b4 .  a4 -  -  .  g4 .  a4 . ',
  'c5 .  e5 .  d5 .  c5 .  a4 .  c5 .  e5 -  -  . ',
  'f5 .  e5 .  d5 .  c5 .  a4 -  -  -  -  -  -  - ',
);

// Le refrain monte d'une quinte et tient ses fins : c'est là que la voix se
// remarque, parce qu'une tenue chantée est ce qu'un carré ne sait pas faire.
const REFRAIN = suite(
  'c5 .  d5 .  e5 .  g5 .  e5 -  -  .  d5 .  c5 . ',
  'd5 .  e5 .  f5 .  e5 .  d5 -  -  -  -  .  c5 . ',
  'e5 .  g5 .  a5 .  g5 .  e5 .  d5 .  c5 -  -  . ',
  'd5 .  c5 .  a4 .  c5 .  d5 -  -  -  -  -  -  - ',
);

const BASSE = suite(
  'c2 .  c2 .  g2 .  c2 .  c2 .  c2 .  e2 .  g2 . ',
  'g2 .  g2 .  d3 .  g2 .  g2 .  g2 .  b2 .  d3 . ',
  'a2 .  a2 .  e3 .  a2 .  a2 .  a2 .  c3 .  e3 . ',
  'f2 .  f2 .  c3 .  f2 .  f2 .  f2 .  a2 .  c3 . ',
);

const NAPPE = suite(
  'e4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'b3 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'c4 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
  'a3 -  -  -  -  -  -  -  -  -  -  -  -  -  -  - ',
);

const CHARLEY = 'h  .  h  .  h  .  h  .  h  .  h  .  h  .  h  . ';
const BATTERIE = 'kh .  h  .  sh .  h  k  kh .  h  .  sh .  h  h ';

export const POUPEE = composer({
  id: 'poupee',
  titre: 'Poupée de données',
  sousTitre: 'voix · do majeur · 145',
  tempoBpm: 145,
  pasParTemps: 4,
  tempsParMesure: 4,
  couleur: '#ff8fd0',
  melodie: {
    timbre: TIMBRE.VOIX,
    volume: 1,
    source: suite(fois(4, VIDE), COUPLET, REFRAIN, COUPLET, REFRAIN, REFRAIN, COUPLET),
  },
  accompagnement: [
    { timbre: TIMBRE.SCIE, volume: 0.46, source: fois(7, BASSE) },
    { timbre: TIMBRE.TRIANGLE, volume: 0.2, source: fois(7, NAPPE) },
  ],
  batterie: suite(fois(4, CHARLEY), fois(24, BATTERIE)),
});

/**
 * Ce que la voix prononce, en boucle.
 *
 * Choisi à l'oreille : les voyelles fermées passent mieux dans l'aigu, les
 * ouvertes donnent du corps aux tenues, et alterner les deux évite que la ligne
 * ne s'aplatisse.
 */
export const VOYELLES_POUPEE = 'a i a o e i a u';
