import { describe, expect, it } from 'vitest';

import { VERDICT, jugerQueue } from '@rythmotom/engine';

import { attente, clorreLesTenues, tenuesHorsCompte, voieDe } from './Jeu.logique.js';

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

describe('attente — la frappe est datée par le geste', () => {
  it('rend le retard entre le geste et son traitement, en secondes', () => {
    expect(attente(1000, 1080)).toBeCloseTo(0.08, 6);
  });
  it('ne vaut rien sans horodatage, ni pour un horodatage venu du futur', () => {
    expect(attente(undefined, 500)).toBe(0);
    expect(attente(0, 500)).toBe(0);
    expect(attente(600, 500)).toBe(0);
  });
  it('se borne à un quart de seconde', () => {
    expect(attente(100, 2000)).toBe(0.25);
  });
});

describe('voieDe — la position sur le clavier d’abord', () => {
  it('lit ev.code : Maj et verrouillage majuscules ne changent rien', () => {
    expect(voieDe({ code: 'KeyD', key: 'D' })).toBe(0);
    expect(voieDe({ code: 'KeyK', key: 'k' })).toBe(3);
    expect(voieDe({ code: 'ArrowUp', key: 'ArrowUp' })).toBe(2);
  });
  it('retombe sur ev.key quand le code manque', () => {
    expect(voieDe({ code: '', key: 'f' })).toBe(1);
    expect(voieDe({ code: 'KeyA', key: 'a' })).toBeUndefined();
  });
});

describe('tenuesHorsCompte — la pause ne juge pas les cordes en cours', () => {
  it('rend les tenues en cours, sans verdict', () => {
    const t = [null, { indice: 4, fin: 3 }, null, { indice: 7, fin: 5 }];
    expect(tenuesHorsCompte(t)).toEqual([{ indice: 4, fin: 3 }, { indice: 7, fin: 5 }]);
    expect(tenuesHorsCompte([null, null, null, null])).toEqual([]);
  });
});
