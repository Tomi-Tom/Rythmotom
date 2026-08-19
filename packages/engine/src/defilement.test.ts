import { describe, expect, it } from 'vitest';

import { ANTICIPATION_DEFAUT, avancementDe, avancerCurseur, visible } from './defilement.js';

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
