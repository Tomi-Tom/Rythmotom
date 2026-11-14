/**
 * Ce qu'il faut faire des tenues encore en cours quand le morceau finit.
 *
 * Extrait de la boucle de `Jeu.tsx` pour être testé sans monter tout l'écran :
 * `onFini` était appelé sans vider `e.tenues`, et une note tenue jusqu'au
 * générique ne rentrait jamais dans le compte — « Tenues x/y » était faux
 * d'une unité, et garder le doigt posé jusqu'à la fin ne coûtait rien.
 */
import type { Verdict } from '@rythmotom/engine';

export interface TenueEnCours {
  readonly indice: number;
  readonly fin: number;
}

export function clorreLesTenues(
  tenues: readonly (TenueEnCours | null)[],
  position: number,
  jugerQueue: (fin: number, relache: number) => Verdict,
): readonly { indice: number; verdict: Verdict }[] {
  const clotures: { indice: number; verdict: Verdict }[] = [];
  for (const tenue of tenues) {
    if (tenue === null) continue;
    clotures.push({ indice: tenue.indice, verdict: jugerQueue(tenue.fin, position) });
  }
  return clotures;
}

/**
 * Les tenues à sortir du compte quand la partie se met en pause.
 *
 * Rend celles qui étaient en cours (pour couper leur son) ; l'appelant vide
 * ensuite les voies. Rien n'est jugé : ni tenue, ni lâchée.
 */
export function tenuesHorsCompte<T extends TenueEnCours>(
  tenues: readonly (T | null)[],
): readonly T[] {
  return tenues.filter((t): t is T => t !== null);
}

/** Les touches : D F J K, ou les flèches. */
export const TOUCHES: Readonly<Record<string, number>> = {
  d: 0, f: 1, j: 2, k: 3, D: 0, F: 1, J: 2, K: 3,
  ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3,
};

/**
 * Les mêmes, par position sur le clavier : Maj ou le verrouillage des
 * majuscules ne changent rien, et D F J K sont au même endroit en AZERTY.
 */
export const CODES: Readonly<Record<string, number>> = {
  KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3,
  ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3,
};

/**
 * Le temps passé entre le geste et son traitement, en secondes.
 *
 * Une frappe est jugée à l'instant du **geste** (`ev.timeStamp`), pas à celui
 * où le gestionnaire tourne : sur une machine chargée, l'évènement attend
 * parfois des dizaines de millisecondes, et un coup parfait serait jugé en
 * retard d'autant. Borné à 250 ms : au-delà, l'horodatage n'est pas fiable.
 */
export function attente(quand: number | undefined, maintenant = performance.now()): number {
  if (quand === undefined || !Number.isFinite(quand) || quand <= 0) return 0;
  return Math.min(0.25, Math.max(0, (maintenant - quand) / 1000));
}

/** La voie d'une touche : la position physique d'abord (`ev.code`), puis le caractère. */
export function voieDe(ev: Pick<KeyboardEvent, 'code' | 'key'>): number | undefined {
  return CODES[ev.code] ?? TOUCHES[ev.key];
}
