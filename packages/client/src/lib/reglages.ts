/**
 * Ce que le navigateur retient d'une visite à l'autre.
 *
 * Trois choses, et une seule compte vraiment : **la calibration**. Redemander à
 * un joueur de refaire huit frappes sur un métronome à chaque partie serait la
 * meilleure façon de garantir qu'il ne le fasse jamais, et qu'il joue donc
 * toute sa vie avec la latence de son casque sur le dos.
 *
 * Tout est lu à travers un garde-fou : `localStorage` peut être plein, désactivé
 * en navigation privée, ou contenir les restes d'une version précédente. Une
 * valeur illisible est remplacée par le défaut, jamais propagée — une
 * anticipation à `NaN` ferait disparaître toutes les notes de l'écran sans un
 * message.
 */

import {
  ANTICIPATION_DEFAUT, ANTICIPATION_MAX, ANTICIPATION_MIN, SANS_CALIBRATION,
  type Calibration, type Difficulte, type Rang,
} from '@rythmotom/engine';

const CLE = 'rythmotom.reglages.v1';

export interface Trace {
  readonly points: number;
  readonly precision: number;
  readonly rang: Rang;
}

/*
 * Le volume n'est pas là, et c'est délibéré.
 *
 * Il est réglé une fois pour toute la collection, par `useVolume()` du cadre
 * commun, sous la clé `tombp.volume`. Le garder aussi ici donnerait deux
 * réponses à la même question — et celle du tiroir des réglages démentirait
 * celle du bouton de son dès qu'on toucherait l'un des deux.
 */
export interface Reglages {
  readonly calibration: Calibration;
  readonly anticipation: number;
  /** Meilleur passage par morceau et difficulté, sous la clé `id/difficulte`. */
  readonly records: Readonly<Record<string, Trace>>;
}

export const REGLAGES_DEFAUT: Reglages = {
  calibration: SANS_CALIBRATION,
  anticipation: ANTICIPATION_DEFAUT,
  records: {},
};

const nombre = (v: unknown, defaut: number, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : defaut;

export function lireReglages(): Reglages {
  try {
    const brut: unknown = JSON.parse(window.localStorage.getItem(CLE) ?? 'null');
    if (brut === null || typeof brut !== 'object') return REGLAGES_DEFAUT;
    const r = brut as Partial<Reglages>;
    const c = (r.calibration ?? {}) as Partial<Calibration>;

    return {
      calibration: {
        decalage: nombre(c.decalage, 0, -0.25, 0.25),
        retenues: nombre(c.retenues, 0, 0, 999),
        dispersion: nombre(c.dispersion, 0, 0, 10),
        // La sortie audio au moment du réglage : sans elle, changer de casque
        // ne pourrait pas être rattrapé à la partie suivante.
        ...(typeof c.sortie === 'number' && Number.isFinite(c.sortie) && c.sortie >= 0 && c.sortie <= 2
          ? { sortie: c.sortie } : {}),
      },
      anticipation: nombre(r.anticipation, ANTICIPATION_DEFAUT, ANTICIPATION_MIN, ANTICIPATION_MAX),
      records: typeof r.records === 'object' && r.records !== null ? r.records : {},
    };
  } catch {
    // Navigation privée, quota plein, JSON d'une autre version : dans tous les
    // cas on joue, avec les valeurs par défaut.
    return REGLAGES_DEFAUT;
  }
}

export function ecrireReglages(r: Reglages): void {
  try {
    window.localStorage.setItem(CLE, JSON.stringify(r));
  } catch {
    // Rien à faire, et surtout rien à dire : perdre son réglage de latence est
    // désagréable, se voir refuser une partie pour cela le serait davantage.
  }
}

export const cleRecord = (morceau: string, difficulte: Difficulte): string =>
  `${morceau}/${difficulte}`;

/** Range une trace si elle bat la précédente. Rend les réglages à écrire. */
export function garderRecord(
  r: Reglages, morceau: string, difficulte: Difficulte, trace: Trace,
): Reglages {
  const cle = cleRecord(morceau, difficulte);
  const ancien = r.records[cle];
  if (ancien !== undefined && ancien.points >= trace.points) return r;
  return { ...r, records: { ...r.records, [cle]: trace } };
}
