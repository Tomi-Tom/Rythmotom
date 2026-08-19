/**
 * La notation : du texte qu'on écrit à la main vers des notes qu'on joue.
 *
 * ─── POURQUOI DU TEXTE ──────────────────────────────────────────────────────
 *
 * Une partition écrite en tableaux d'objets ne se relit pas, donc ne se corrige
 * pas, donc ne se compose pas. En une ligne de texte on voit le rythme *en
 * regardant la ligne* — les silences font des trous, les tenues des traits — et
 * c'est exactement ce dont on a besoin pour juger si une mesure sonne bien.
 *
 * ```
 * melodie: 'e4 g4 a4 . | c5 -  -  . | a4 g4 e4 . | d4 -  -  . '
 * batterie: 'k h s h   | k h s h    | k h s h    | k h s ho   '
 * ```
 *
 * ─── LA BARRE DE MESURE EST UN GARDE-FOU, PAS UNE DÉCORATION ────────────────
 *
 * Chaque `|` est vérifié : une mesure qui ne tombe pas juste est une faute de
 * frappe, et elle décale **tout ce qui suit**. Sans ce contrôle, une croche
 * oubliée à la mesure 3 se manifeste par un morceau qui « sonne bizarre » vers
 * la fin, et l'on cherche pendant une heure. Avec, on reçoit le numéro de la
 * mesure et le compte attendu.
 *
 * C'est la même décision que partout ailleurs dans la maison : ce qui peut être
 * vérifié à la lecture l'est, et l'erreur porte un nom.
 */

import { midiDe } from './gamme.js';
import { PERCUSSION, type Frappe, type Note, type Percussion } from './partition.js';

/** Une partition mal écrite. Elle dit la mesure fautive : c'est tout l'intérêt. */
export class PartitionIllisible extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PartitionIllisible';
  }
}

/** Le silence. */
const SILENCE = '.';
/** La prolongation : la note précédente dure un pas de plus. */
const TENUE = '-';

export interface Cadre {
  /** Combien de pas doit contenir une mesure. */
  readonly pasParMesure: number;
  /** Pour les messages : quelle piste on est en train de lire. */
  readonly nom: string;
}

/**
 * Découpe une ligne en mesures, vérifie chacune, et rend la suite des symboles.
 *
 * Les barres sont facultatives — une ligne d'une seule mesure n'en a pas besoin
 * — mais dès qu'il y en a une, toutes les mesures sont comptées.
 */
function symbolesDe(source: string, cadre: Cadre): string[] {
  const mesures = source.split('|').map((m) => m.trim()).filter((m) => m.length > 0);
  const symboles: string[] = [];

  for (const [i, mesure] of mesures.entries()) {
    const pas = mesure.split(/\s+/).filter((s) => s.length > 0);
    if (mesures.length > 1 && pas.length !== cadre.pasParMesure) {
      throw new PartitionIllisible(
        `${cadre.nom}, mesure ${i + 1} : ${pas.length} pas au lieu de ${cadre.pasParMesure}`,
      );
    }
    symboles.push(...pas);
  }

  if (symboles.length % cadre.pasParMesure !== 0) {
    throw new PartitionIllisible(
      `${cadre.nom} : ${symboles.length} pas en tout, ce qui ne fait pas un compte `
      + `rond de mesures de ${cadre.pasParMesure}`,
    );
  }
  return symboles;
}

/**
 * Combien de pas une ligne **écrit**, silences de fin compris.
 *
 * Ce n'est pas la même chose que la position de la dernière note : une piste qui
 * se tait pendant les deux dernières mesures les couvre quand même. C'est cette
 * mesure-là qu'il faut comparer d'une piste à l'autre, sans quoi une fin en
 * silence passerait pour une piste trop courte.
 */
export const compterPas = (source: string, cadre: Cadre): number =>
  symbolesDe(source, cadre).length;

/**
 * Lit une ligne de notes.
 *
 * Une note occupe un pas ; chaque `-` qui la suit lui en ajoute un. Un `-` en
 * tête de ligne n'a rien à prolonger et c'est une erreur, pas un silence :
 * accepter silencieusement une tenue sans note masquerait une note effacée par
 * mégarde.
 */
export function lireNotes(source: string, cadre: Cadre): Note[] {
  const symboles = symbolesDe(source, cadre);
  const notes: Note[] = [];
  let derniere: { pas: number; duree: number; midi: number } | null = null;

  for (const [pas, symbole] of symboles.entries()) {
    if (symbole === SILENCE) {
      derniere = null;
      continue;
    }
    if (symbole === TENUE) {
      if (derniere === null) {
        throw new PartitionIllisible(
          `${cadre.nom}, pas ${pas + 1} : une tenue « - » sans note à prolonger`,
        );
      }
      derniere.duree += 1;
      continue;
    }
    // `midiDe` lève `NoteIllisible` sur tout ce qui n'est pas une note, ce qui
    // attrape aussi les symboles de batterie écrits dans une ligne de notes.
    const note = { pas, duree: 1, midi: midiDe(symbole) };
    notes.push(note);
    derniere = note;
  }
  return notes;
}

/** Les symboles de batterie, choisis pour se distinguer d'un nom de note. */
const PERCUSSIONS: Readonly<Record<string, Percussion>> = {
  k: PERCUSSION.GROSSE,
  s: PERCUSSION.CLAIRE,
  h: PERCUSSION.CHARLEY,
  o: PERCUSSION.OUVERT,
};

/**
 * Lit une ligne de batterie.
 *
 * Un symbole peut en porter plusieurs — `ks` frappe la grosse caisse et la
 * caisse claire ensemble — parce qu'une batterie joue par définition plusieurs
 * pièces au même instant, et qu'écrire une ligne par pièce rendrait la lecture
 * du rythme impossible.
 */
export function lireBatterie(source: string, cadre: Cadre): Frappe[] {
  const symboles = symbolesDe(source, cadre);
  const frappes: Frappe[] = [];

  for (const [pas, symbole] of symboles.entries()) {
    if (symbole === SILENCE) continue;
    for (const lettre of symbole) {
      const percussion = PERCUSSIONS[lettre];
      if (percussion === undefined) {
        throw new PartitionIllisible(
          `${cadre.nom}, pas ${pas + 1} : « ${lettre} » n'est pas une pièce de batterie `
          + `(k, s, h, o)`,
        );
      }
      frappes.push({ pas, percussion });
    }
  }
  return frappes;
}
