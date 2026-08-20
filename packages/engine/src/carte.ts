/**
 * Le format de fichier d'une carte de notes.
 *
 * ─── POURQUOI IL VIT ICI ────────────────────────────────────────────────────
 *
 * Le format était écrit à trois endroits : `analyser.mjs` le produisait,
 * `pistes/index.ts` le relisait, et le fil d'analyse du navigateur en
 * fabriquait une troisième variante. Trois copies d'une même convention, dont
 * aucune ne se savait liée aux autres — le jour où l'on ajoute un champ, deux
 * d'entre elles l'ignorent en silence.
 *
 * ─── LES CLÉS SONT COURTES, ET C'EST DÉLIBÉRÉ ───────────────────────────────
 *
 * Une carte de morceau dense contient sept cents notes. Écrire `instant` plutôt
 * que `i` sur chacune ajoute cinq kilo-octets par fichier, soit cent quarante
 * pour le catalogue, pour une lisibilité dont personne ne profite : ces
 * fichiers se lisent avec un éditeur de cartes, pas à l'œil nu.
 *
 * ─── ÉCRITE À LA MAIN OU MESURÉE ────────────────────────────────────────────
 *
 * C'est la distinction qui compte pour le jeu. Une carte **mesurée** est une
 * réserve : `repartirPiste` y taille selon la difficulté, choisit les notes,
 * pose les figures, ajoute les doubles. Une carte **écrite** est une décision :
 * quelqu'un a placé ces notes-là, à cet endroit-là, et les re-sculpter
 * reviendrait à jeter son travail — l'éditeur ne servirait à rien.
 *
 * Le champ `ecrite` porte donc une vraie conséquence, et non une étiquette
 * documentaire. Quand il est vrai, la carte est jouée **telle quelle**.
 */

import type { NoteCarte } from './grille.js';
import { DIFFICULTES, type Difficulte } from './voies.js';

/** La forme compacte d'une note. */
export interface NoteJSON {
  /** Instant en secondes depuis le début du fichier. */
  readonly i: number;
  /** Position sur la grille, en subdivisions. */
  readonly p: number;
  /** Voie, de 0 (grave, à gauche) à 3. */
  readonly v: number;
  /** Fin d'une tenue. Absent pour une frappe simple. */
  readonly f?: number;
  /** Force de l'attaque, de 0 à 1. Sert à choisir quoi garder. */
  readonly force: number;
}

export interface CarteJSON {
  readonly id: string;
  readonly tempoBpm: number;
  readonly subdivision: number;
  /** Secondes avant le premier temps. */
  readonly offset: number;
  readonly duree: number;
  /** Part des attaques tombant sur la grille. Absent d'une carte écrite. */
  readonly accord?: number;
  /**
   * Vrai si un humain a posé ces notes.
   *
   * Le jeu joue alors la carte **telle quelle**, sans en tailler une part selon
   * la difficulté : c'est la seule façon qu'un éditeur ait un sens.
   */
  readonly ecrite?: boolean;
  /** Pour quelle difficulté la carte écrite a été pensée. */
  readonly difficulte?: Difficulte;
  /** Le titre, quand la carte voyage seule. */
  readonly titre?: string;
  readonly notes: readonly NoteJSON[];
}

/** Le nombre de décimales gardées sur les instants. */
const PRECISION = 1000;

const arrondir = (x: number): number => Math.round(x * PRECISION) / PRECISION;

export const deplier = (n: NoteJSON): NoteCarte => ({
  instant: n.i,
  pas: n.p,
  voie: n.v,
  fin: n.f ?? n.i,
  tenue: n.f !== undefined,
  force: n.force,
});

export const plier = (n: NoteCarte): NoteJSON => ({
  // Arrondi à la milliseconde : la grille est régulière, donc les décimales
  // au-delà ne portent aucune information et triplent le poids du fichier.
  i: arrondir(n.instant),
  p: n.pas,
  v: n.voie,
  ...(n.tenue ? { f: arrondir(n.fin) } : {}),
  force: Math.round(n.force * 100) / 100,
});

/** Ce qu'une carte lue rend, avant qu'on lui ajoute son étiquette. */
export interface CarteLue {
  readonly id: string;
  readonly tempoBpm: number;
  readonly subdivision: number;
  readonly offset: number;
  readonly duree: number;
  readonly ecrite: boolean;
  readonly difficulte: Difficulte | null;
  readonly titre: string | null;
  readonly notes: readonly NoteCarte[];
}

export class CarteIllisible extends Error {}

const nombre = (v: unknown, nom: string): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new CarteIllisible(`« ${nom} » doit être un nombre`);
  }
  return v;
};

/**
 * Relit un fichier de carte, en refusant ce qui ferait un jeu injouable.
 *
 * La validation n'est pas de la politesse : un fichier vient d'un éditeur, d'un
 * script, ou de quelqu'un d'autre, et une carte dont les notes sortent des voies
 * ou dont le tempo vaut zéro ne provoquerait pas d'erreur — elle donnerait un
 * morceau qui ne se joue pas, sans rien dire de pourquoi.
 */
export function lireCarteJSON(brut: unknown, nbVoies: number): CarteLue {
  if (typeof brut !== 'object' || brut === null) {
    throw new CarteIllisible('ce fichier n’est pas une carte');
  }
  const c = brut as Partial<CarteJSON>;

  if (typeof c.id !== 'string' || c.id === '') {
    throw new CarteIllisible('« id » manquant');
  }
  const tempoBpm = nombre(c.tempoBpm, 'tempoBpm');
  if (tempoBpm <= 0) throw new CarteIllisible('le tempo doit être positif');

  const subdivision = nombre(c.subdivision, 'subdivision');
  if (!Number.isInteger(subdivision) || subdivision < 1) {
    throw new CarteIllisible('la subdivision doit être un entier positif');
  }

  const duree = nombre(c.duree, 'duree');
  if (duree <= 0) throw new CarteIllisible('la durée doit être positive');

  if (!Array.isArray(c.notes)) throw new CarteIllisible('« notes » manquant');

  const notes = c.notes.map((n: NoteJSON, rang: number) => {
    const i = nombre(n?.i, `notes[${rang}].i`);
    const v = nombre(n?.v, `notes[${rang}].v`);
    if (!Number.isInteger(v) || v < 0 || v >= nbVoies) {
      throw new CarteIllisible(`la note ${rang} tombe hors des ${nbVoies} voies`);
    }
    if (n.f !== undefined && n.f < i) {
      throw new CarteIllisible(`la note ${rang} finit avant de commencer`);
    }
    return deplier({
      i,
      p: Math.round(nombre(n?.p, `notes[${rang}].p`)),
      v,
      ...(n.f !== undefined ? { f: n.f } : {}),
      force: typeof n?.force === 'number' ? n.force : 1,
    });
  });

  const difficulte = typeof c.difficulte === 'string'
    && (DIFFICULTES as readonly string[]).includes(c.difficulte)
    ? (c.difficulte as Difficulte)
    : null;

  return {
    id: c.id,
    tempoBpm,
    subdivision,
    offset: typeof c.offset === 'number' ? c.offset : 0,
    duree,
    ecrite: c.ecrite === true,
    difficulte,
    titre: typeof c.titre === 'string' ? c.titre : null,
    // Le jugement suppose partout des notes triées ; un fichier écrit à la main
    // n'a aucune raison de l'être.
    notes: [...notes].sort((a, b) => a.instant - b.instant),
  };
}

/** Fabrique le contenu d'un fichier de carte. */
export function ecrireCarteJSON(carte: CarteLue & { accord?: number }): CarteJSON {
  return {
    id: carte.id,
    ...(carte.titre !== null ? { titre: carte.titre } : {}),
    tempoBpm: carte.tempoBpm,
    subdivision: carte.subdivision,
    offset: carte.offset,
    duree: carte.duree,
    ...(carte.accord !== undefined ? { accord: carte.accord } : {}),
    ...(carte.ecrite ? { ecrite: true } : {}),
    ...(carte.difficulte !== null ? { difficulte: carte.difficulte } : {}),
    notes: carte.notes.map(plier),
  };
}
