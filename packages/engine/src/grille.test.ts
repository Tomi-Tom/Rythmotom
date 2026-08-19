/**
 * Le calage de grille, et le faux ami qu'il a failli laisser passer.
 */

import { describe, expect, it } from 'vitest';

import { calerGrille, chercherTempoLibre } from './grille.js';
import type { Onset } from './onsets.js';

/** Des attaques parfaitement régulières, une tous les `intervalle` secondes. */
const regulier = (intervalle: number, combien: number): Onset[] =>
  Array.from({ length: combien }, (_, i) => ({
    instant: i * intervalle,
    force: 1,
    brillance: 1000 + (i % 4) * 400,
  }));

describe('la recherche de tempo à l’aveugle', () => {
  it('ne se laisse pas prendre par une grille qui vise entre les cases', () => {
    /*
     * Le piège, découvert en important un fichier fabriqué exprès à 128.
     *
     * Ses attaques tombent toutes les croches, soit 234 ms. Une grille à **96**
     * affiche elle aussi 100 % d'accord : les croches y valent une subdivision
     * et demie, et un offset de 39 ms les place à mi-chemin entre deux pas —
     * donc à 39 ms de part et d'autre, ce qui reste sous la tolérance d'un tiers
     * de subdivision. Toutes les attaques sont « sur la grille » et **aucune
     * n'est sur un pas**.
     *
     * Le départage par la lenteur seule choisissait donc 96, et le jeu jugeait
     * ensuite chaque frappe juste comme fausse d'une demi-subdivision.
     */
    const croche = 60 / 128 / 2;
    const tempo = chercherTempoLibre(regulier(croche, 170), 4);
    expect(tempo.bpm).toBeCloseTo(128, 0);
  });

  it('préfère toujours le tempo lent quand les deux tombent aussi juste', () => {
    // Le piège des multiples, lui, reste géré : à 200, une grille à 100 aligne
    // exactement les mêmes attaques, une case sur deux tombant dans le vide. On
    // décrit alors la pulsation qu'un auditeur taperait du pied.
    const noire = 60 / 100;
    const tempo = chercherTempoLibre(regulier(noire, 120), 4, 80);
    expect(tempo.bpm).toBeCloseTo(100, 0);
  });

  it('mesure la mi-distance dans le serrage, là où l’accord ne voit rien', () => {
    // C'est l'invariant sur lequel repose la correction : les deux calages
    // comptent autant d'attaques, un seul les met sur un pas.
    const croche = 60 / 128 / 2;
    const onsets = regulier(croche, 170);
    const juste = calerGrille(onsets, 128, 4);
    const entreDeux = calerGrille(onsets, 96, 4);

    expect(entreDeux.accord).toBeCloseTo(juste.accord, 2);
    expect(juste.serrage).toBeLessThan(entreDeux.serrage / 2);
  });
});
