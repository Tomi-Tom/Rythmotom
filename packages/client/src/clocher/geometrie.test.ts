/**
 * La géométrie du clocher : ce qui doit tenir quelle que soit la fenêtre.
 */
import { describe, expect, it } from 'vitest';

import { avancementDuBas, geometrie, modeDe, yDe } from './geometrie.js';

describe('la scène en paysage', () => {
  it('donne la même image, à l’échelle près, en 1920, 1440 et 1280 de large', () => {
    const grand = geometrie(1920, 1080);
    for (const [l, h] of [[1440, 810], [1280, 720]] as const) {
      const g = geometrie(l, h);
      expect(g.voies).toEqual(grand.voies);
      expect(g.ligne).toBe(grand.ligne);
      expect(g.echelle).toBeCloseTo(l / 1920);
    }
  });

  it('élargit la scène au lieu de mettre des bandes, et garde le cadre centré', () => {
    const g = geometrie(2560, 1080);
    expect(g.largeur).toBeCloseTo(2560);
    expect(g.ox).toBeCloseTo(320);
    expect(g.voies[0]).toBeCloseTo(714 + 320);
  });

  it('range les cloches de la plus grosse (grave) à la plus petite (aiguë)', () => {
    const g = geometrie(1920, 1080);
    const tailles = g.cloches.map((c) => c.l);
    expect([...tailles].sort((a, b) => b - a)).toEqual(tailles);
    g.cloches.forEach((c, i) => expect(c.x + c.l / 2).toBeCloseTo(g.voies[i] as number));
  });

  it('pose la ligne de frappe dans le tiers bas', () => {
    const g = geometrie(1920, 1080);
    expect(g.ligne / g.hauteur).toBeGreaterThan(0.66);
    expect(g.ligne / g.hauteur).toBeLessThan(0.9);
  });
});

describe('le téléphone tenu droit', () => {
  it('passe en portrait quand la fenêtre est plus haute que large', () => {
    expect(modeDe(390, 844)).toBe('portrait');
    expect(modeDe(1280, 720)).toBe('paysage');
  });

  it('donne toute la largeur aux quatre couloirs', () => {
    const g = geometrie(390, 844);
    expect(g.largeurVoie * 4 * g.echelle).toBeGreaterThan(390 * 0.85);
    expect(g.touche.y + g.touche.taille).toBeLessThan(g.hauteur);
    expect(g.ligne).toBeLessThan(g.touche.y);
  });
});

describe('la course d’une languette', () => {
  it('sort de sous sa cloche et arrive sur la ligne', () => {
    const g = geometrie(1920, 1080);
    expect(yDe(g, 0)).toBe(g.haut);
    expect(yDe(g, 1)).toBe(g.ligne);
    expect(yDe(g, avancementDuBas(g))).toBeCloseTo(g.hauteur);
  });
});
