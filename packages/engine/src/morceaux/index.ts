/**
 * Le répertoire, dans l'ordre où on l'apprend.
 *
 * Trois morceaux, trois tempos, trois modes. L'ordre n'est pas un classement de
 * qualité mais une pente : chacun demande une chose que le précédent n'exigeait
 * pas — la régularité, puis la vitesse, puis l'anticipation d'une phrase qu'on
 * ne devine pas.
 */

import type { Morceau } from '../partition.js';
import { KLAXON } from './klaxon.js';
import { ORAGE_SEC } from './orage-sec.js';
import { POUPEE, VOYELLES_POUPEE } from './poupee.js';
import { VEILLEUSE } from './veilleuse.js';

export { KLAXON, ORAGE_SEC, POUPEE, VEILLEUSE, VOYELLES_POUPEE };

export const REPERTOIRE: readonly Morceau[] = [VEILLEUSE, KLAXON, POUPEE, ORAGE_SEC];

export const morceauDe = (id: string): Morceau | undefined =>
  REPERTOIRE.find((m) => m.id === id);
