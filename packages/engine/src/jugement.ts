/**
 * Le jugement d'une frappe.
 *
 * ─── LES FENÊTRES, ET POURQUOI ELLES SONT CELLES-LÀ ─────────────────────────
 *
 * Un humain entraîné place une frappe à ±20 ms d'un métronome ; un joueur
 * ordinaire à ±50 ; et l'on cesse d'entendre deux sons comme simultanés vers
 * 30 ms. Les fenêtres suivent ces trois seuils plutôt qu'une échelle inventée :
 *
 * - **parfait** à 35 ms : la note tombe dans le même instant perçu que le temps ;
 * - **bien** à 75 ms : on entend le décalage, la phrase tient encore ;
 * - **passable** à 130 ms : c'est faux, mais c'est la même note ;
 * - au-delà, ce n'est plus la même note, et l'on ne juge rien.
 *
 * ─── LE TEMPS EST CELUI DU SON, JAMAIS CELUI DE L'ÉCRAN ─────────────────────
 *
 * Toutes les valeurs de ce fichier sont en secondes, dans le référentiel de
 * `AudioContext.currentTime`. Le moteur n'a aucun moyen de savoir ce que l'écran
 * affiche, et c'est voulu : un jeu de rythme qui juge sur la position d'un objet
 * dessiné juge la carte graphique.
 */

import type { NoteDeVoie } from './voies.js';

export const VERDICT = {
  PARFAIT: 'parfait',
  BIEN: 'bien',
  PASSABLE: 'passable',
  /** Une note passée sans frappe. */
  MANQUEE: 'manquee',
  /** Une frappe sans note en face. */
  DANS_LE_VIDE: 'vide',
  /** Une tenue menée jusqu'au bout. */
  TENUE: 'tenue',
  /** Une tenue relâchée trop tôt. */
  LACHEE: 'lachee',
} as const;

export type Verdict = (typeof VERDICT)[keyof typeof VERDICT];

/** Les demi-fenêtres, en secondes. Un écart s'y compare en valeur absolue. */
export const FENETRE = {
  PARFAIT: 0.035,
  BIEN: 0.075,
  PASSABLE: 0.13,
} as const;

/**
 * Le verdict d'un écart signé, en secondes.
 *
 * Négatif : en avance. Positif : en retard. La symétrie est voulue — être en
 * avance n'est pas plus pardonnable qu'être en retard, et les jeux qui
 * favorisent un côté apprennent au joueur à jouer faux.
 */
export function juger(ecart: number): Verdict {
  const e = Math.abs(ecart);
  if (e <= FENETRE.PARFAIT) return VERDICT.PARFAIT;
  if (e <= FENETRE.BIEN) return VERDICT.BIEN;
  if (e <= FENETRE.PASSABLE) return VERDICT.PASSABLE;
  return VERDICT.DANS_LE_VIDE;
}

/**
 * De combien on peut lâcher une tenue en avance sans la perdre.
 *
 * Plus large que la fenêtre de frappe — 160 ms contre 130 — et ce n'est pas une
 * indulgence : relâcher est un geste **passif**, on cesse d'appuyer, et la main
 * le fait toujours un peu avant que l'esprit ne le décide. Juger le
 * relâchement aussi durement que l'attaque punirait une imprécision que
 * personne ne peut corriger, et rendrait les tenues détestables.
 *
 * Tenir **au-delà** de la fin ne coûte rien : la note est déjà acquise, et
 * exiger de lâcher à l'instant juste ajouterait une seconde attaque là où la
 * musique n'en demande pas.
 */
export const FENETRE_QUEUE = 0.16;

/** Une tenue relâchée à cet instant est-elle réussie ? */
export const jugerQueue = (fin: number, relache: number): Verdict =>
  relache >= fin - FENETRE_QUEUE ? VERDICT.TENUE : VERDICT.LACHEE;

/**
 * La note que cette frappe vise, s'il y en a une.
 *
 * On prend, **dans la voie frappée et parmi les notes pas encore jugées**, la
 * plus ancienne dont la fenêtre contient la frappe.
 *
 * Pas la plus proche : les fenêtres de ±130 ms se chevauchent dès que deux
 * notes d'une voie sont à moins de 260 ms, et un joueur en retard de 50 ms sur
 * la première d'une paire à 99 ms est plus près de la seconde. La lui donner
 * faisait passer la première ratée et tomber la frappe suivante dans le vide :
 * jusqu'à 2 835 notes perdues sur les 123 cartes à +100 ms. Or le joueur non
 * calé, ou qui suit le son dans un casque, est presque toujours en retard.
 *
 * L'inverse — une frappe en avance sur la seconde alors que la première est
 * encore jugeable — ne coûte rien en simulation : la première reçoit un
 * verdict au lieu d'être manquée, et la seconde attend la frappe suivante.
 *
 * Rend l'indice dans `notes`, ou `null` si la frappe part dans le vide.
 */
export function viser(
  notes: readonly NoteDeVoie[],
  jugees: ReadonlySet<number>,
  voie: number,
  instant: number,
): number | null {
  for (const [i, n] of notes.entries()) {
    if (n.voie !== voie || jugees.has(i)) continue;
    // Les notes sont triées : passé la fenêtre par la droite, tout le reste est
    // plus loin encore.
    if (n.instant - instant > FENETRE.PASSABLE) return null;
    if (Math.abs(n.instant - instant) <= FENETRE.PASSABLE) return i;
  }
  return null;
}

/**
 * Les notes définitivement passées à cet instant.
 *
 * Une note dont la fenêtre est refermée est manquée, et il faut le dire au
 * moment où cela devient vrai — pas à la fin du morceau. Rendue en indices,
 * pour que l'appelant les marque comme jugées.
 */
export function echues(
  notes: readonly NoteDeVoie[],
  jugees: ReadonlySet<number>,
  instant: number,
): number[] {
  const perdues: number[] = [];
  for (const [i, n] of notes.entries()) {
    if (n.instant + FENETRE.PASSABLE >= instant) break; // triées : le reste est à venir
    if (!jugees.has(i)) perdues.push(i);
  }
  return perdues;
}
