/**
 * Le compte des points, et ce qu'il vaut.
 *
 * Le score est ici la chose la moins importante du jeu, et le fichier le dit :
 * quand la mélodie ne sonne que si on la joue, **on sait déjà si l'on est bon**
 * — on l'entend. Le compteur ne sert donc pas à informer, il sert à donner une
 * raison de recommencer, et c'est le seul critère qui a guidé ce qui suit.
 *
 * D'où deux choix qui ne se déduisent pas l'un de l'autre :
 *
 * - le **multiplicateur de série** monte par paliers de dix et plafonne à
 *   quatre. Il récompense la tenue d'une phrase entière, ce qui est justement
 *   l'unité musicale, et non la note isolée ;
 * - la **précision** est comptée à part et sans multiplicateur. C'est elle qui
 *   décide du rang. Un joueur qui perd sa série au milieu d'un beau morceau
 *   n'est pas rétrogradé de deux rangs pour un accident.
 */

import { VERDICT, type Verdict } from './jugement.js';

/**
 * Ce que vaut chaque verdict, avant multiplicateur.
 *
 * La queue d'une tenue vaut 150 : la moitié d'une frappe parfaite. Tenir n'est
 * pas difficile — c'est ne rien faire — mais cela occupe un doigt pendant que
 * les autres voies continuent, et c'est cette gêne-là qu'on paie.
 */
export const POINTS: Readonly<Record<Verdict, number>> = {
  [VERDICT.PARFAIT]: 300,
  [VERDICT.BIEN]: 200,
  [VERDICT.PASSABLE]: 100,
  [VERDICT.TENUE]: 150,
  [VERDICT.MANQUEE]: 0,
  [VERDICT.LACHEE]: 0,
  [VERDICT.DANS_LE_VIDE]: 0,
};

/** Ce que chaque verdict vaut en précision, de 0 à 1. */
const EXACTITUDE: Readonly<Record<Verdict, number>> = {
  [VERDICT.PARFAIT]: 1,
  [VERDICT.BIEN]: 0.7,
  [VERDICT.PASSABLE]: 0.35,
  [VERDICT.TENUE]: 1,
  [VERDICT.MANQUEE]: 0,
  // Une tenue lâchée n'est pas une note manquée : la tête a été frappée, et
  // elle a déjà été comptée. Ce qu'on perd, c'est la queue.
  [VERDICT.LACHEE]: 0,
  [VERDICT.DANS_LE_VIDE]: 0,
};

/** Dix notes tenues font monter d'un cran, jusqu'à quatre. */
export const SERIE_PAR_CRAN = 10;
export const MULTIPLICATEUR_MAX = 4;

export const multiplicateurDe = (serie: number): number =>
  Math.min(MULTIPLICATEUR_MAX, 1 + Math.floor(serie / SERIE_PAR_CRAN));

export interface Compte {
  readonly points: number;
  readonly serie: number;
  readonly meilleureSerie: number;
  readonly parfait: number;
  readonly bien: number;
  readonly passable: number;
  readonly manquee: number;
  readonly vide: number;
  readonly tenue: number;
  readonly lachee: number;
  /** Somme des exactitudes, pour la moyenne finale. */
  readonly exactitude: number;
  /** Combien de notes ont été jugées, frappées ou manquées. */
  readonly jugees: number;
}

export const COMPTE_NEUF: Compte = {
  points: 0, serie: 0, meilleureSerie: 0,
  parfait: 0, bien: 0, passable: 0, manquee: 0, vide: 0,
  tenue: 0, lachee: 0,
  exactitude: 0, jugees: 0,
};

/**
 * Le compte après un verdict.
 *
 * Une frappe dans le vide **ne casse pas la série**. C'est délibéré : sur un
 * jeu où l'on tape sur une colonne entière, le doigt qui ripe est une faute de
 * l'interface plus que du joueur, et punir deux fois — le silence dans la
 * mélodie, puis la série — n'apprend rien. Elle est comptée à part, et se voit
 * dans le résultat.
 */
export function compter(c: Compte, verdict: Verdict): Compte {
  if (verdict === VERDICT.DANS_LE_VIDE) {
    return { ...c, vide: c.vide + 1 };
  }

  // Lâcher une tenue casse la série au même titre qu'une note manquée : c'est
  // une faute de jeu, contrairement au doigt qui ripe à côté d'une colonne.
  const casse = verdict === VERDICT.MANQUEE || verdict === VERDICT.LACHEE;
  const serie = casse ? 0 : c.serie + 1;
  const points = c.points + POINTS[verdict] * multiplicateurDe(c.serie);

  return {
    points,
    serie,
    meilleureSerie: Math.max(c.meilleureSerie, serie),
    parfait: c.parfait + (verdict === VERDICT.PARFAIT ? 1 : 0),
    bien: c.bien + (verdict === VERDICT.BIEN ? 1 : 0),
    passable: c.passable + (verdict === VERDICT.PASSABLE ? 1 : 0),
    manquee: c.manquee + (verdict === VERDICT.MANQUEE ? 1 : 0),
    tenue: c.tenue + (verdict === VERDICT.TENUE ? 1 : 0),
    lachee: c.lachee + (verdict === VERDICT.LACHEE ? 1 : 0),
    vide: c.vide,
    exactitude: c.exactitude + EXACTITUDE[verdict],
    jugees: c.jugees + 1,
  };
}

/** La précision, de 0 à 1. Aucune note jugée vaut zéro, pas une division par zéro. */
export const precisionDe = (c: Compte): number =>
  c.jugees === 0 ? 0 : c.exactitude / c.jugees;

export const RANGS = ['S', 'A', 'B', 'C', 'D'] as const;
export type Rang = (typeof RANGS)[number];

/** À partir de quelle précision on décroche chaque rang. */
const SEUILS: readonly (readonly [Rang, number])[] = [
  ['S', 0.95], ['A', 0.85], ['B', 0.7], ['C', 0.5],
];

/**
 * Le rang final.
 *
 * `S` demande 95 % : c'est atteignable en tenant la phrase, pas en frappant
 * chaque note au millième. Un seuil à 99 % ferait du rang le plus haut une
 * affaire de matériel — écran, casque, latence — et non de musique.
 */
export function rangDe(precision: number): Rang {
  for (const [rang, seuil] of SEUILS) if (precision >= seuil) return rang;
  return 'D';
}

/**
 * A-t-on joué toutes les notes proprement, sans en manquer une seule ?
 *
 * Une tenue lâchée est une faute au même titre qu'une note manquée : sans
 * cela, vingt-deux tenues lâchées sur vingt-deux valaient encore la mention.
 */
export const sansFaute = (c: Compte): boolean =>
  c.jugees > 0 && c.manquee === 0 && c.lachee === 0;

/**
 * Toutes parfaites : la mention qui vaut d'être annoncée.
 *
 * Une queue de tenue menée au bout compte dans `jugees` sans compter dans
 * `parfait` ; elle n'a pas de « parfait » à elle, et c'est la réussir qui
 * compte. La compter avec les parfaites, sinon aucune bande — toutes ont des
 * tenues — ne pourrait jamais finir « tout parfait ».
 */
export const toutParfait = (c: Compte): boolean =>
  c.jugees > 0 && c.parfait + c.tenue === c.jugees;
