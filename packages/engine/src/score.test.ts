import { describe, expect, it } from 'vitest';

import { VERDICT } from './jugement.js';
import {
  COMPTE_NEUF, MULTIPLICATEUR_MAX, compter, multiplicateurDe, precisionDe, rangDe,
  sansFaute, toutParfait,
} from './score.js';

const enchainer = (...verdicts: Parameters<typeof compter>[1][]) =>
  verdicts.reduce(compter, COMPTE_NEUF);

describe('le multiplicateur de série', () => {
  it('monte d’un cran toutes les dix notes tenues', () => {
    expect(multiplicateurDe(0)).toBe(1);
    expect(multiplicateurDe(9)).toBe(1);
    expect(multiplicateurDe(10)).toBe(2);
    expect(multiplicateurDe(30)).toBe(4);
  });

  it('plafonne, pour qu’un morceau long ne vaille pas mille fois un court', () => {
    expect(multiplicateurDe(1000)).toBe(MULTIPLICATEUR_MAX);
  });
});

describe('le compte', () => {
  it('ajoute les points du verdict, au multiplicateur du moment', () => {
    expect(compter(COMPTE_NEUF, VERDICT.PARFAIT).points).toBe(300);
    const dix = enchainer(...Array(10).fill(VERDICT.PARFAIT));
    // La onzième note profite du cran gagné par les dix premières.
    expect(compter(dix, VERDICT.PARFAIT).points - dix.points).toBe(600);
  });

  it('remet la série à zéro sur une note manquée', () => {
    const c = enchainer(VERDICT.PARFAIT, VERDICT.PARFAIT, VERDICT.MANQUEE);
    expect(c.serie).toBe(0);
    expect(c.meilleureSerie).toBe(2);
  });

  it('ne casse pas la série sur une frappe dans le vide', () => {
    // Sur une colonne entière tapable, le doigt qui ripe est une faute de
    // l'interface : le silence dans la mélodie suffit comme punition.
    const c = enchainer(VERDICT.PARFAIT, VERDICT.DANS_LE_VIDE, VERDICT.PARFAIT);
    expect(c.serie).toBe(2);
    expect(c.vide).toBe(1);
  });

  it('ne compte pas une frappe dans le vide comme une note jugée', () => {
    // Sinon la précision tomberait pour un geste qui n'a rien à voir avec une
    // note, et deux joueurs identiques auraient des rangs différents.
    const c = enchainer(VERDICT.PARFAIT, VERDICT.DANS_LE_VIDE);
    expect(c.jugees).toBe(1);
    expect(precisionDe(c)).toBe(1);
  });
});

describe('la précision et le rang', () => {
  it('vaut zéro sans aucune note jugée, plutôt que de diviser par zéro', () => {
    expect(precisionDe(COMPTE_NEUF)).toBe(0);
    expect(rangDe(precisionDe(COMPTE_NEUF))).toBe('D');
  });

  it('donne le rang le plus haut à 95 %, pas à la perfection', () => {
    // Exiger 99 % ferait du rang S une affaire de matériel — écran, casque,
    // latence — et non de musique.
    expect(rangDe(0.95)).toBe('S');
    expect(rangDe(0.949)).toBe('A');
  });

  it('descend les marches dans l’ordre', () => {
    expect([1, 0.9, 0.75, 0.6, 0.2].map(rangDe)).toEqual(['S', 'A', 'B', 'C', 'D']);
  });

  it('pèse un « bien » plus qu’un « passable », et une manquée à rien', () => {
    expect(precisionDe(enchainer(VERDICT.BIEN))).toBeCloseTo(0.7, 6);
    expect(precisionDe(enchainer(VERDICT.PASSABLE))).toBeCloseTo(0.35, 6);
    expect(precisionDe(enchainer(VERDICT.MANQUEE))).toBe(0);
  });
});

describe('les mentions', () => {
  it('reconnaît un morceau sans faute', () => {
    expect(sansFaute(enchainer(VERDICT.PARFAIT, VERDICT.PASSABLE))).toBe(true);
    expect(sansFaute(enchainer(VERDICT.PARFAIT, VERDICT.MANQUEE))).toBe(false);
  });

  it('n’accorde rien sur un morceau pas encore commencé', () => {
    expect(sansFaute(COMPTE_NEUF)).toBe(false);
    expect(toutParfait(COMPTE_NEUF)).toBe(false);
  });

  it('reconnaît le sans-faute intégral', () => {
    expect(toutParfait(enchainer(VERDICT.PARFAIT, VERDICT.PARFAIT))).toBe(true);
    expect(toutParfait(enchainer(VERDICT.PARFAIT, VERDICT.BIEN))).toBe(false);
  });

  it('compte une tenue menée au bout comme parfaite pour la mention', () => {
    // Chaque queue de tenue réussie compte dans `jugees` sans compter dans
    // `parfait` : sans cela, aucune bande (toutes ont des tenues) ne pouvait
    // jamais finir « tout parfait ».
    const joue = enchainer(VERDICT.PARFAIT, VERDICT.TENUE, VERDICT.PARFAIT);
    expect(toutParfait(joue)).toBe(true);
    expect(sansFaute(joue)).toBe(true);
  });

  it('refuse les deux mentions à une tenue lâchée', () => {
    // 22 tenues lâchées sur 22 donnaient « sans faute » : une tenue lâchée est
    // une faute, au même titre qu'une note manquée.
    const lache = enchainer(VERDICT.PARFAIT, VERDICT.LACHEE);
    expect(toutParfait(lache)).toBe(false);
    expect(sansFaute(lache)).toBe(false);
  });
});
