import { describe, expect, it } from 'vitest';

import {
  ANTICIPATION_DEFAUT, ANTICIPATION_MAX, ANTICIPATION_MIN, VITESSES, anticipationDe,
  avancementDe, avancerCurseur, visible, vitesseDe,
} from './defilement.js';

describe('l’avancement d’une note', () => {
  it('vaut 1 exactement quand la note tombe', () => {
    expect(avancementDe(10, 10)).toBe(1);
  });

  it('vaut 0 à l’entrée en scène, une anticipation plus tôt', () => {
    expect(avancementDe(10, 10 - ANTICIPATION_DEFAUT)).toBeCloseTo(0, 9);
  });

  it('reste négatif avant l’entrée, pour que rien ne s’empile en haut', () => {
    expect(avancementDe(10, 5)).toBeLessThan(0);
    expect(visible(avancementDe(10, 5))).toBe(false);
  });

  it('dépasse 1 une fois la ligne franchie', () => {
    expect(avancementDe(10, 10.2)).toBeGreaterThan(1);
  });

  it('avance à vitesse constante', () => {
    const a = avancementDe(10, 9.5);
    const b = avancementDe(10, 9);
    expect(a - b).toBeCloseTo(0.5 / ANTICIPATION_DEFAUT, 9);
  });

  it('garde le même temps d’anticipation quelle que soit la taille de l’écran', () => {
    // Le fichier ne rend pas de pixels : c'est ce qui rend le jeu identique sur
    // un téléphone et sur un moniteur.
    expect(avancementDe(10, 9.25, 1.5)).toBeCloseTo(0.5, 9);
    expect(avancementDe(10, 9.5, 1)).toBeCloseTo(0.5, 9);
  });
});

describe('la vitesse de défilement', () => {
  it('ne déplace jamais l’instant où la note doit être frappée', () => {
    /*
     * L'inquiétude qu'on a forcément en touchant ce réglage : est-ce que jouer
     * plus vite décale les frappes ? Non — l'avancement vaut 1 à l'instant de
     * la note, quelle que soit l'anticipation. Ce qui change est la distance
     * parcourue avant d'y arriver, pas le moment d'y arriver.
     */
    for (const anticipation of [0.25, 0.5, 1, 1.5, 3]) {
      expect(avancementDe(12.34, 12.34, anticipation)).toBe(1);
    }
  });

  it('écarte les notes proportionnellement à la vitesse', () => {
    // C'est tout l'intérêt du réglage : à densité égale, doubler la vitesse
    // double l'écart à l'écran entre deux notes voisines.
    const ecart = (anticipation: number) =>
      avancementDe(10, 9.9, anticipation) - avancementDe(10.2, 9.9, anticipation);
    expect(ecart(0.5)).toBeCloseTo(ecart(1) * 2, 6);
    expect(ecart(0.25)).toBeCloseTo(ecart(1) * 4, 6);
  });

  it('propose des crans qui restent dans les bornes', () => {
    for (const v of VITESSES) {
      const a = anticipationDe(v);
      expect(a).toBeGreaterThanOrEqual(ANTICIPATION_MIN - 1e-9);
      expect(a).toBeLessThanOrEqual(ANTICIPATION_MAX + 1e-9);
    }
  });

  it('fait de ×1 le réglage d’usine', () => {
    expect(anticipationDe(1)).toBe(ANTICIPATION_DEFAUT);
    expect(vitesseDe(ANTICIPATION_DEFAUT)).toBe(1);
  });
});

describe('le curseur des notes visibles', () => {
  const instants = [1, 2, 3, 4, 5];

  it('ne bouge pas tant que rien n’est sorti', () => {
    expect(avancerCurseur(instants, 0, 0)).toBe(0);
    expect(avancerCurseur(instants, 0, 1)).toBe(0);
  });

  it('laisse la note un instant à l’écran après la ligne', () => {
    // Elle doit avoir le temps d'être vue sortir, sinon elle disparaît sous le
    // doigt au moment précis où l'on frappe.
    expect(avancerCurseur(instants, 0, 1.05)).toBe(0);
  });

  it('avance quand les notes sont franchement passées', () => {
    expect(avancerCurseur(instants, 0, 3.5)).toBe(3);
  });

  it('ne recule jamais', () => {
    expect(avancerCurseur(instants, 3, 0)).toBe(3);
  });

  it('atteint la fin sans déborder', () => {
    expect(avancerCurseur(instants, 0, 100)).toBe(instants.length);
  });
});
