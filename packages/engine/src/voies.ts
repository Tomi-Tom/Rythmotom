/**
 * Où tombe chaque note, et qui la joue.
 *
 * ─── LA VOIE SE DÉDUIT DE LA HAUTEUR ────────────────────────────────────────
 *
 * On aurait pu distribuer les notes sur les quatre voies au hasard, ou à tour de
 * rôle. On les range par **hauteur** : les graves à gauche, les aiguës à droite.
 *
 * Ce n'est pas une coquetterie. La piste dessine alors la mélodie — elle monte
 * quand la mélodie monte — et l'on anticipe le geste suivant en *entendant* la
 * phrase, pas seulement en la lisant. Un saut d'octave traverse l'écran, une
 * broderie reste sur place. C'est le seul choix qui fasse du défilement autre
 * chose qu'un tapis roulant.
 *
 * La découpe se fait sur les **hauteurs distinctes du morceau**, et non sur
 * l'étendue en demi-tons. Une mélodie qui tourne autour de trois notes serrées
 * et monte une fois à l'octave occuperait sinon une seule voie pendant tout le
 * morceau, et la quatrième une fois.
 *
 * Et les frontières sont placées pour équilibrer le **nombre de notes**, pas le
 * nombre de hauteurs. Découper onze hauteurs en quatre paquets de trois paraît
 * juste et ne l'est pas : les trois notes du milieu d'une mélodie en portent la
 * moitié à elles seules, et la colonne correspondante prend tout le morceau
 * pendant que les autres regardent. L'ordre grave-vers-aigu est conservé —
 * donc la piste dessine toujours la mélodie — seules les frontières bougent.
 *
 * ─── LA DIFFICULTÉ EST UN PARTAGE, PAS UN APPAUVRISSEMENT ───────────────────
 *
 * Ce que le joueur ne prend pas, la machine le joue. La mélodie s'entend donc
 * **entière** dans les trois difficultés, et l'on n'a jamais l'impression de
 * jouer une version diminuée du morceau : on en tient une part plus ou moins
 * grande. C'est ce que la synthèse permet et qu'une piste enregistrée
 * interdirait.
 */

import { instantDe, type Morceau, type Note } from './partition.js';

export const NB_VOIES = 4;

export const DIFFICULTE = {
  /** Les temps. On double la machine sur la charpente du morceau. */
  FACILE: 'facile',
  /** Les temps et les demi-temps. */
  NORMAL: 'normal',
  /** Tout. La machine se tait, la mélodie ne tient plus qu'à vous. */
  DIFFICILE: 'difficile',
} as const;

export type Difficulte = (typeof DIFFICULTE)[keyof typeof DIFFICULTE];

export const DIFFICULTES: readonly Difficulte[] = [
  DIFFICULTE.FACILE, DIFFICULTE.NORMAL, DIFFICULTE.DIFFICILE,
];

/**
 * À partir de quelle durée une note se **tient** au lieu de se frapper.
 *
 * Trois pas, soit trois double-croches. En dessous, demander au joueur de
 * maintenir puis de relâcher dans la foulée ne produit aucune sensation de
 * tenue : c'est une frappe avec une contrainte de plus.
 *
 * Le seuil est en **pas** et non en secondes, donc il suit le tempo : une tenue
 * de trois pas dure 187 ms à 152 et 312 ms à 96, et dans les deux cas c'est la
 * même figure musicale. Un seuil en millisecondes ferait des tenues partout
 * dans les morceaux lents et nulle part dans les rapides.
 */
export const PAS_TENUE_MIN = 3;

/** Une note de la mélodie, placée sur une voie et dans le temps. */
export interface NoteDeVoie {
  readonly note: Note;
  readonly voie: number;
  /** Secondes depuis le début du morceau. */
  readonly instant: number;
  /**
   * Instant où la tenue se relâche. Égal à `instant` pour une frappe simple.
   */
  readonly fin: number;
  /** Faut-il maintenir la voie enfoncée jusqu'à `fin` ? */
  readonly tenue: boolean;
}

/**
 * Les hauteurs distinctes de la mélodie, triées du grave à l'aigu.
 *
 * Elles viennent de la mélodie seule : ni la basse ni l'accompagnement ne
 * doivent pouvoir déplacer une colonne.
 */
export const hauteursDe = (m: Morceau): number[] =>
  [...new Set(m.melodie.notes.map((n) => n.midi))].sort((a, b) => a - b);

/** À quelle voie va chaque hauteur du morceau. */
export type TableDesVoies = ReadonlyMap<number, number>;

/**
 * Range les hauteurs du morceau en quatre voies de charge comparable.
 *
 * On parcourt les hauteurs du grave à l'aigu et l'on change de voie quand la
 * part de notes déjà rangées franchit le quart suivant. Deux garde-fous :
 *
 * - avec quatre hauteurs ou moins, chacune prend sa voie et les colonnes du
 *   haut restent vides. Un morceau à trois notes n'a rien à mettre dans la
 *   quatrième, et l'y forcer inventerait un mouvement que la musique ne fait
 *   pas ;
 * - on avance de voie dès qu'il ne reste plus que juste assez de hauteurs pour
 *   les remplir, sinon une note très répétée en fin de mélodie laisserait deux
 *   colonnes vides.
 */
export function tableDesVoies(m: Morceau): TableDesVoies {
  const occurrences = new Map<number, number>();
  for (const n of m.melodie.notes) {
    occurrences.set(n.midi, (occurrences.get(n.midi) ?? 0) + 1);
  }
  const hauteurs = [...occurrences.keys()].sort((a, b) => a - b);
  const table = new Map<number, number>();

  if (hauteurs.length <= NB_VOIES) {
    hauteurs.forEach((h, i) => table.set(h, i));
    return table;
  }

  const total = m.melodie.notes.length;
  let cumul = 0;
  let voie = 0;

  for (const [i, hauteur] of hauteurs.entries()) {
    table.set(hauteur, voie);
    cumul += occurrences.get(hauteur) ?? 0;

    const hauteursRestantes = hauteurs.length - i - 1;
    const voiesRestantes = NB_VOIES - voie - 1;
    const quartFranchi = cumul >= (total * (voie + 1)) / NB_VOIES;

    if (voiesRestantes > 0 && (quartFranchi || hauteursRestantes <= voiesRestantes)) {
      voie += 1;
    }
  }
  return table;
}

/** La voie d'une hauteur, de 0 (grave) à 3 (aigu). */
export const voieDe = (midi: number, table: TableDesVoies): number => table.get(midi) ?? 0;

/** Le pas est-il sur un temps ? sur un demi-temps ? */
const surTemps = (pas: number, pasParTemps: number): boolean => pas % pasParTemps === 0;
const surDemiTemps = (pas: number, pasParTemps: number): boolean =>
  pasParTemps % 2 === 0 && pas % (pasParTemps / 2) === 0;

/** La note revient-elle au joueur, à cette difficulté ? */
export function auJoueur(pas: number, pasParTemps: number, difficulte: Difficulte): boolean {
  switch (difficulte) {
    case DIFFICULTE.FACILE:
      return surTemps(pas, pasParTemps);
    case DIFFICULTE.NORMAL:
      return surDemiTemps(pas, pasParTemps);
    case DIFFICULTE.DIFFICILE:
      return true;
  }
}

export interface Repartition {
  /** Ce que le joueur doit frapper, dans l'ordre du temps. */
  readonly aJouer: readonly NoteDeVoie[];
  /** Ce que la machine joue à sa place, pour que la mélodie reste entière. */
  readonly machine: readonly Note[];
}

/** Partage la mélodie entre le joueur et la machine. */
export function repartir(m: Morceau, difficulte: Difficulte): Repartition {
  const table = tableDesVoies(m);
  const aJouer: NoteDeVoie[] = [];
  const machine: Note[] = [];

  for (const note of m.melodie.notes) {
    if (auJoueur(note.pas, m.pasParTemps, difficulte)) {
      const tenue = note.duree >= PAS_TENUE_MIN;
      aJouer.push({
        note,
        voie: voieDe(note.midi, table),
        instant: instantDe(m, note.pas),
        // La queue s'arrête à la fin écrite de la note : c'est la même durée
        // que la machine jouerait, donc tenir jusqu'au bout rend exactement la
        // phrase qui était composée.
        fin: instantDe(m, note.pas + (tenue ? note.duree : 0)),
        tenue,
      });
    } else {
      machine.push(note);
    }
  }

  // Les notes arrivent déjà dans l'ordre du temps, la partition étant lue de
  // gauche à droite ; on le garantit tout de même, parce que tout le jugement
  // en dépend et qu'un morceau pourrait un jour être assemblé autrement.
  aJouer.sort((a, b) => a.instant - b.instant);
  return { aJouer, machine };
}
