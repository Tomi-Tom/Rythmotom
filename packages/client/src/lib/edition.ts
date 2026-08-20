/**
 * Le modèle d'une carte en cours d'écriture.
 *
 * ─── ON ÉDITE DES PAS, PAS DES SECONDES ─────────────────────────────────────
 *
 * Une note posée par un humain vit sur la **grille** : troisième double-croche
 * de la deuxième mesure, et non « 1,237 s ». Garder l'instant comme source de
 * vérité obligerait à le recalculer à chaque changement de tempo, ferait dériver
 * les notes par arrondis successifs, et rendrait impossible de dire si deux
 * notes tombent ensemble — trois problèmes qui disparaissent en indexant par le
 * pas.
 *
 * L'instant se déduit du pas au moment de jouer et d'exporter, jamais l'inverse.
 *
 * ─── UNE NOTE PAR CASE ──────────────────────────────────────────────────────
 *
 * Une case, c'est un pas et une voie. On ne peut pas en superposer deux, ce qui
 * n'est pas une limitation mais la définition : deux notes au même endroit
 * seraient une seule note frappée deux fois. Les **doubles** sont deux cases du
 * même pas sur deux voies, exactement comme le jeu les traite.
 */

import {
  dureeSubdivision, ecrireCarteJSON, NB_VOIES,
  type CarteJSON, type CarteLue, type Difficulte, type NoteCarte,
} from '@rythmotom/engine';

/** Une note telle qu'on la pose : sur la grille, avec une longueur en pas. */
export interface NoteEditee {
  readonly pas: number;
  readonly voie: number;
  /** Longueur de la tenue, en subdivisions. Zéro pour une frappe simple. */
  readonly longueur: number;
}

export interface Chantier {
  readonly id: string;
  readonly titre: string;
  readonly tempoBpm: number;
  readonly subdivision: number;
  readonly offset: number;
  readonly duree: number;
  readonly difficulte: Difficulte;
  readonly notes: readonly NoteEditee[];
}

/** L'identité d'une case : un pas et une voie. */
export const cle = (pas: number, voie: number): string => `${pas}:${voie}`;

/** La durée d'un pas, en secondes. */
export const pasDe = (c: Chantier): number =>
  dureeSubdivision(c.tempoBpm, c.subdivision);

/** L'instant d'un pas, en secondes depuis le début du fichier. */
export const instantDu = (c: Chantier, pas: number): number =>
  c.offset + pas * pasDe(c);

/** Le dernier pas que la durée du morceau permet. */
export const dernierPas = (c: Chantier): number =>
  Math.max(0, Math.floor((c.duree - c.offset) / pasDe(c)));

/** La note posée sur cette case, s'il y en a une. */
export const noteA = (c: Chantier, pas: number, voie: number): NoteEditee | undefined =>
  c.notes.find((n) => n.pas === pas && n.voie === voie);

/**
 * Pose une note, ou la retire si elle est déjà là.
 *
 * Le même geste fait les deux : c'est ce qu'on attend d'une grille, et cela
 * évite un mode « gomme » dont il faudrait se souvenir.
 */
export function basculer(c: Chantier, pas: number, voie: number): Chantier {
  const existante = noteA(c, pas, voie);
  if (existante !== undefined) {
    return { ...c, notes: c.notes.filter((n) => n !== existante) };
  }
  if (pas < 0 || voie < 0 || voie >= NB_VOIES) return c;
  return { ...c, notes: [...c.notes, { pas, voie, longueur: 0 }] };
}

/**
 * Change la longueur d'une tenue.
 *
 * Bornée à ce qui reste avant la note suivante **de la même voie** : une tenue
 * qui recouvrirait la frappe d'après ne se jouerait pas, le doigt étant déjà
 * posé. On s'arrête un pas avant, pour la respiration.
 */
export function allonger(
  c: Chantier, pas: number, voie: number, longueur: number,
): Chantier {
  const suivante = c.notes
    .filter((n) => n.voie === voie && n.pas > pas)
    .reduce<number | null>((min, n) => (min === null || n.pas < min ? n.pas : min), null);
  const place = suivante === null ? Infinity : suivante - pas - 1;
  const bornee = Math.max(0, Math.min(longueur, place, dernierPas(c) - pas));

  return {
    ...c,
    notes: c.notes.map((n) => (n.pas === pas && n.voie === voie
      ? { ...n, longueur: bornee } : n)),
  };
}

/** Efface tout : la case départ. */
export const vider = (c: Chantier): Chantier => ({ ...c, notes: [] });

/** Les notes, triées comme le jeu les attend. */
const ordonnees = (c: Chantier): NoteEditee[] =>
  [...c.notes].sort((a, b) => (a.pas - b.pas) || (a.voie - b.voie));

/** Ce que le jeu joue : des notes de carte, instants calculés depuis la grille. */
export function versNotes(c: Chantier): NoteCarte[] {
  const pas = pasDe(c);
  return ordonnees(c).map((n) => {
    const instant = instantDu(c, n.pas);
    return {
      instant,
      pas: n.pas,
      voie: n.voie,
      fin: instant + n.longueur * pas,
      tenue: n.longueur > 0,
      // Une note écrite à la main n'a pas de force mesurée : elles se valent
      // toutes, et rien dans le jeu ne s'en sert pour une carte écrite.
      force: 1,
    };
  });
}

/** Le fichier à exporter. */
export const versFichier = (c: Chantier): CarteJSON => ecrireCarteJSON({
  id: c.id,
  titre: c.titre,
  tempoBpm: c.tempoBpm,
  subdivision: c.subdivision,
  offset: c.offset,
  duree: c.duree,
  ecrite: true,
  difficulte: c.difficulte,
  notes: versNotes(c),
});

/**
 * Reprend une carte existante.
 *
 * Sert à deux choses, et la seconde compte autant que la première : rouvrir un
 * fichier qu'on a écrit, et **partir de l'analyse automatique** pour la
 * corriger. Écrire cinq cents notes à la main est un travail ; en déplacer
 * trente en est un autre.
 */
export function depuisCarte(lue: CarteLue, difficulte: Difficulte): Chantier {
  const pas = dureeSubdivision(lue.tempoBpm, lue.subdivision);
  const vues = new Set<string>();
  const notes: NoteEditee[] = [];

  for (const n of lue.notes) {
    const k = cle(n.pas, n.voie);
    // Une carte mesurée peut poser deux attaques sur la même case ; l'éditeur
    // n'en connaît qu'une, et la seconde serait invisible et inatteignable.
    if (vues.has(k)) continue;
    vues.add(k);
    notes.push({
      pas: n.pas,
      voie: n.voie,
      longueur: n.tenue ? Math.max(1, Math.round((n.fin - n.instant) / pas)) : 0,
    });
  }

  return {
    id: lue.id,
    titre: lue.titre ?? lue.id,
    tempoBpm: lue.tempoBpm,
    subdivision: lue.subdivision,
    offset: lue.offset,
    duree: lue.duree,
    difficulte: lue.difficulte ?? difficulte,
    notes,
  };
}
