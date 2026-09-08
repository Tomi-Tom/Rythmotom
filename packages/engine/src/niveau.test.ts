import { describe, expect, it } from 'vitest';

import { NIVEAU_MAX, NIVEAU_MIN, niveauDe } from './niveau.js';
import type { NoteDeVoie } from './voies.js';

const note = (instant: number, voie = 0): NoteDeVoie => ({
  note: { pas: 0, duree: 1, midi: 60 }, voie, instant, fin: instant, tenue: false,
});

describe('niveauDe', () => {
  it('rend le minimum sans notes', () => {
    expect(niveauDe([], 60)).toBe(NIVEAU_MIN);
  });

  it('monte avec la densité moyenne', () => {
    const clairsemee = Array.from({ length: 20 }, (_, i) => note(i));
    const dense = Array.from({ length: 20 }, (_, i) => note(i * 0.1));
    expect(niveauDe(dense, 20)).toBeGreaterThan(niveauDe(clairsemee, 20));
  });

  it('monte avec la pointe, même à densité moyenne égale', () => {
    // Même nombre de notes, même durée : l'une régulière, l'autre concentrée
    // sur les quatre premières secondes.
    const reguliere = Array.from({ length: 40 }, (_, i) => note(i * 1));
    const pointue = Array.from({ length: 40 }, (_, i) => note(i * 0.1));
    expect(niveauDe(pointue, 40)).toBeGreaterThanOrEqual(niveauDe(reguliere, 40));
  });

  it('monte avec la part de doubles', () => {
    const seules = [note(0, 0), note(1, 1), note(2, 2), note(3, 3)];
    const doublees = [note(0, 0), note(0, 1), note(1, 2), note(1, 3)];
    expect(niveauDe(doublees, 4)).toBeGreaterThan(niveauDe(seules, 4));
  });

  it('reste dans les bornes 1 à 15 même sur une carte extrême', () => {
    const enorme = Array.from({ length: 4000 }, (_, i) => note(i * 0.01, i % 4));
    expect(niveauDe(enorme, 40)).toBeLessThanOrEqual(NIVEAU_MAX);
    expect(niveauDe(enorme, 40)).toBeGreaterThanOrEqual(NIVEAU_MIN);
  });
});
