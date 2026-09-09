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
