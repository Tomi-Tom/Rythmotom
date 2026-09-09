import { describe, expect, it } from 'vitest';

import { VERDICT, jugerQueue } from '@rythmotom/engine';

import { clorreLesTenues } from './Jeu.logique.js';

describe('clorreLesTenues', () => {
  it('juge une tenue encore en cours au générique comme TENUE si elle est allée assez loin', () => {
    const tenues: (null | { indice: number; fin: number })[] = [
      { indice: 3, fin: 10 }, null, null, null,
    ];
    const verdicts = clorreLesTenues(tenues, 10.02, jugerQueue);
    expect(verdicts).toEqual([{ indice: 3, verdict: VERDICT.TENUE }]);
  });

  it('juge LACHEE une tenue coupée net par la fin du morceau', () => {
    const tenues = [{ indice: 1, fin: 10 }, null, null, null];
    const verdicts = clorreLesTenues(tenues, 9.5, jugerQueue);
    expect(verdicts).toEqual([{ indice: 1, verdict: VERDICT.LACHEE }]);
  });

  it('ne rend rien quand aucune voie ne tient une note', () => {
    expect(clorreLesTenues([null, null, null, null], 10, jugerQueue)).toEqual([]);
  });
});
