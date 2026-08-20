/**
 * Le niveau de chaque bande, par difficulté.
 *
 * **Fichier engendré par `scripts/niveaux.mjs`. Ne pas le modifier à la main :
 * il serait réécrit, et l'écart ne se verrait qu'au prochain regard.**
 *
 * Il existe parce que le niveau se déduit de la carte taillée, et que les cartes
 * vivent hors du paquet — les calculer à l'ouverture du menu ferait télécharger
 * trois cents kilo-octets pour afficher trente-six chiffres.
 */

import { DIFFICULTES, type Difficulte } from '@rythmotom/engine';

/** Dans l'ordre de `DIFFICULTES` : facile, normal, difficile. */
const NIVEAUX: Readonly<Record<string, readonly number[]>> = {
  'ascend': [5, 9, 13],
  'blippy-trance': [4, 7, 11],
  'bow-for-me': [6, 9, 12],
  'celebration-and-fear': [6, 10, 12],
  'dancepad': [6, 10, 12],
  'drama': [5, 8, 11],
  'energizing': [4, 6, 8],
  'extended': [4, 8, 12],
  'flying-temple': [5, 8, 12],
  'glory-days': [5, 9, 11],
  'happy-game-show': [5, 9, 10],
  'jaycore': [6, 10, 12],
  'logic-or-emotions': [5, 8, 9],
  'lost-utopia': [5, 9, 13],
  'mega-hyper-ultrastorm': [6, 11, 12],
  'mental-corruption': [5, 9, 13],
  'passing-timeline': [6, 11, 12],
  'pixel-nya': [5, 7, 10],
  'pixelland': [6, 10, 11],
  'psychic': [6, 11, 12],
  'ripped-apart': [6, 11, 13],
  'rollin-at-5': [6, 10, 11],
  'smallcar': [5, 9, 12],
  'space-jazz': [5, 7, 8],
  'starting-over': [4, 7, 10],
  'stomper': [6, 9, 12],
  'summon-the-rawk': [7, 11, 13],
  'synesthesia': [4, 7, 10],
  'the-lab': [5, 9, 12],
  'toe': [4, 8, 12],
  'townie-loop': [3, 5, 6],
  'vessel-of-eternity': [5, 9, 13],
  'video-dungeon-boss': [4, 7, 9],
  'video-dungeon-crawl': [3, 4, 5],
  'voxel-revolution': [4, 8, 12],
  'whats-cooking': [6, 11, 12],
  'zen-devils': [7, 11, 12],
};

/** Le niveau d'une bande, ou `null` si on ne l'a pas calculé. */
export function niveauDeBande(id: string, difficulte: Difficulte): number | null {
  const rang = DIFFICULTES.indexOf(difficulte);
  return NIVEAUX[id]?.[rang] ?? null;
}
