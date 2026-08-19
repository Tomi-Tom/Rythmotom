/**
 * Ce qu'est un morceau, pour ce jeu.
 *
 * Le type dit le concept : la **mélodie** est un champ à part, et non une piste
 * parmi d'autres. C'est elle que le joueur tient, c'est la seule dont l'absence
 * s'entend, et tout le reste du moteur — répartition, jugement, score — ne parle
 * que d'elle. L'accompagnement, lui, est ce qui tourne quoi qu'il arrive.
 *
 * Aucune durée n'est écrite en secondes. Tout est en **pas**, la subdivision
 * déclarée du morceau, et la conversion en temps n'a lieu qu'au moment de
 * planifier un son. Un morceau reste donc la même chose à n'importe quel tempo,
 * et un test n'a pas à connaître de millisecondes.
 */

/** Le timbre d'une piste. Le client sait les fabriquer ; le moteur les nomme. */
export const TIMBRE = {
  /** Carré étroit et net : la voix du dessus, celle qu'on suit. */
  PULSE: 'pulse',
  /** Dent de scie grave, un peu sale : le socle. */
  SCIE: 'scie',
  /** Triangle doux : les tenues et les arpèges de fond. */
  TRIANGLE: 'triangle',
  /**
   * Une voix chantée, faite de formants.
   *
   * Une voyelle n'est rien d'autre qu'un son riche en harmoniques filtré par
   * trois bosses de résonance — celles de la bouche et de la gorge. En plaçant
   * ces trois bosses aux bons endroits, une dent de scie devient un « a » ou un
   * « i », et l'on obtient une voix de synthèse. C'est le principe de tous les
   * chanteurs virtuels ; les vrais y ajoutent des années de travail sur les
   * transitions, mais la voyelle tenue, elle, tient en trois filtres.
   *
   * C'est aussi la seule façon d'avoir une voix dans ce jeu sans poser de
   * question de droits — et, mieux : **c'est le joueur qui la fait chanter**,
   * puisque la mélodie n'existe que s'il la joue.
   */
  VOIX: 'voix',
} as const;

export type Timbre = (typeof TIMBRE)[keyof typeof TIMBRE];

/** Les quatre pièces de la batterie. Bruit filtré, pas d'échantillon. */
export const PERCUSSION = {
  GROSSE: 'grosse',
  CLAIRE: 'claire',
  CHARLEY: 'charley',
  OUVERT: 'ouvert',
} as const;

export type Percussion = (typeof PERCUSSION)[keyof typeof PERCUSSION];

/** Une note : où elle tombe, combien de temps elle tient, et à quelle hauteur. */
export interface Note {
  /** Position depuis le début du morceau, en pas. */
  readonly pas: number;
  /** Durée en pas. Un pas au minimum. */
  readonly duree: number;
  /** Numéro MIDI, `c4` valant 60. */
  readonly midi: number;
}

/** Une frappe de batterie. Elle n'a pas de durée : un coup n'en a pas. */
export interface Frappe {
  readonly pas: number;
  readonly percussion: Percussion;
}

export interface PisteNotes {
  readonly timbre: Timbre;
  /** De 0 à 1. Le mélange est décidé ici, pas dans le client. */
  readonly volume: number;
  readonly notes: readonly Note[];
}

export interface Morceau {
  readonly id: string;
  readonly titre: string;
  readonly sousTitre: string;
  /** Noires par minute. */
  readonly tempoBpm: number;
  /** Combien de pas dans un temps. 4 = double-croches. */
  readonly pasParTemps: number;
  /** Combien de temps dans une mesure. 4 = quatre-quatre. */
  readonly tempsParMesure: number;
  /**
   * La ligne du joueur.
   *
   * Elle est écrite **entière**, telle qu'elle doit s'entendre. Ce que le joueur
   * n'en prend pas, la machine le joue : voir `repartition.ts`.
   */
  readonly melodie: PisteNotes;
  readonly accompagnement: readonly PisteNotes[];
  readonly batterie: readonly Frappe[];
  /** La teinte de la cartouche et des voies, en `#rrggbb`. */
  readonly couleur: string;
}

/** Combien de pas dure une mesure. */
export const pasParMesure = (m: Pick<Morceau, 'pasParTemps' | 'tempsParMesure'>): number =>
  m.pasParTemps * m.tempsParMesure;

/**
 * La durée d'un pas, en secondes.
 *
 * C'est la seule porte entre les pas et le temps réel, et elle est ici plutôt
 * que dans le client pour que les tests puissent la traverser.
 */
export const secondesParPas = (m: Pick<Morceau, 'tempoBpm' | 'pasParTemps'>): number =>
  60 / m.tempoBpm / m.pasParTemps;

/** L'instant d'un pas depuis le début du morceau, en secondes. */
export const instantDe = (m: Pick<Morceau, 'tempoBpm' | 'pasParTemps'>, pas: number): number =>
  pas * secondesParPas(m);

/** Le dernier pas occupé par quoi que ce soit, batterie comprise. */
export function dernierPas(m: Morceau): number {
  let fin = 0;
  const voir = (pas: number, duree: number) => {
    if (pas + duree > fin) fin = pas + duree;
  };
  for (const n of m.melodie.notes) voir(n.pas, n.duree);
  for (const p of m.accompagnement) for (const n of p.notes) voir(n.pas, n.duree);
  for (const f of m.batterie) voir(f.pas, 1);
  return fin;
}

/** La durée totale du morceau, en secondes. */
export const dureeDe = (m: Morceau): number => instantDe(m, dernierPas(m));
