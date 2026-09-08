import { describe, expect, it } from 'vitest';

import { CarteIllisible, deplier, ecrireCarteJSON, lireCarteJSON, plier } from './carte.js';

const CARTE_VALIDE = {
  id: 'essai', tempoBpm: 120, subdivision: 4, offset: 0, duree: 10,
  notes: [
    { i: 0, p: 0, v: 0, force: 1 },
    { i: 0.5, p: 4, v: 1, f: 1.2, force: 0.8 },
  ],
};

describe('lireCarteJSON', () => {
  it('relit une carte valide, triée par instant', () => {
    const c = lireCarteJSON(CARTE_VALIDE, 4);
    expect(c.id).toBe('essai');
    expect(c.notes).toHaveLength(2);
    expect(c.notes[0]?.instant).toBeLessThanOrEqual(c.notes[1]?.instant ?? Infinity);
  });

  it('déplie une note tenue et une note simple', () => {
    const c = lireCarteJSON(CARTE_VALIDE, 4);
    expect(c.notes[1]).toMatchObject({ instant: 0.5, fin: 1.2, tenue: true });
    expect(c.notes[0]).toMatchObject({ fin: 0, tenue: false });
  });

  it('refuse ce qui n’est pas un objet', () => {
    expect(() => lireCarteJSON(null, 4)).toThrow(CarteIllisible);
    expect(() => lireCarteJSON('carte', 4)).toThrow(CarteIllisible);
  });

  it('refuse un id manquant', () => {
    expect(() => lireCarteJSON({ ...CARTE_VALIDE, id: '' }, 4)).toThrow(CarteIllisible);
  });

  it('refuse un tempo nul ou négatif', () => {
    expect(() => lireCarteJSON({ ...CARTE_VALIDE, tempoBpm: 0 }, 4)).toThrow(CarteIllisible);
    expect(() => lireCarteJSON({ ...CARTE_VALIDE, tempoBpm: -10 }, 4)).toThrow(CarteIllisible);
  });

  it('refuse une note hors des voies', () => {
    const carte = { ...CARTE_VALIDE, notes: [{ i: 0, p: 0, v: 9, force: 1 }] };
    expect(() => lireCarteJSON(carte, 4)).toThrow(/hors des 4 voies/);
  });

  it('refuse une note qui finit avant de commencer', () => {
    const carte = { ...CARTE_VALIDE, notes: [{ i: 2, p: 0, v: 0, f: 1, force: 1 }] };
    expect(() => lireCarteJSON(carte, 4)).toThrow(/finit avant de commencer/);
  });

  it('accepte une carte écrite, avec sa difficulté', () => {
    const carte = { ...CARTE_VALIDE, ecrite: true, difficulte: 'difficile' };
    const c = lireCarteJSON(carte, 4);
    expect(c.ecrite).toBe(true);
    expect(c.difficulte).toBe('difficile');
  });

  it('ignore une difficulté inconnue plutôt que de planter', () => {
    const c = lireCarteJSON({ ...CARTE_VALIDE, difficulte: 'impossible' }, 4);
    expect(c.difficulte).toBeNull();
  });
});

describe('plier / déplier', () => {
  it('font l’aller-retour sur une note tenue', () => {
    const carte = lireCarteJSON(CARTE_VALIDE, 4);
    const relue = lireCarteJSON(ecrireCarteJSON(carte), 4);
    expect(relue.notes).toEqual(carte.notes);
  });

  it('arrondit à la milliseconde, pas au-delà', () => {
    const note = deplier({ i: 1.23456, p: 0, v: 0, force: 1 });
    expect(plier(note).i).toBe(1.235);
  });
});
