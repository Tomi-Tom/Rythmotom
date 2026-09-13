/**
 * Les couleurs de voie.
 *
 * On ne teste pas le dessin — il n'y a rien à en dire qu'une capture d'écran ne
 * dirait mieux — mais la fonction qui décide des teintes, parce qu'elle porte
 * une décision de lisibilité : à quatre colonnes serrées sur un téléphone, la
 * position seule se lit mal du coin de l'œil, donc la voie doit aussi
 * s'entendre dans la couleur.
 */

import { describe, expect, it } from 'vitest';

import { NB_VOIES } from '@rythmotom/engine';

import {
  affaissementDe, cicatriseA, couleurVoie, intensiteRespirationDe, LIGNE, secousseDe,
} from './piste.js';

/** Les trois canaux d'un `rgba(...)`. */
const canaux = (css: string): number[] => {
  const m = /rgba\((\d+), (\d+), (\d+)/.exec(css);
  if (m === null) throw new Error(`pas une couleur : ${css}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};

/**
 * La clarté perçue, et non la somme des canaux.
 *
 * L'œil ne pèse pas les trois primaires pareil : un vert pur paraît bien plus
 * clair qu'un bleu pur de même intensité. Additionner les canaux donnait un
 * classement faux dès que la teinte tournait — le test le disait, et il avait
 * raison de le dire.
 */
const clarte = (css: string): number => {
  const [r, v, b] = canaux(css) as [number, number, number];
  return 0.299 * r + 0.587 * v + 0.114 * b;
};

/** L'angle de teinte, en degrés. */
const teinteDe = (css: string): number => {
  const [r, v, b] = canaux(css).map((c) => c / 255) as [number, number, number];
  const max = Math.max(r, v, b);
  const d = max - Math.min(r, v, b);
  if (d === 0) return 0;
  const h = max === r ? ((v - b) / d + (v < b ? 6 : 0)) : max === v ? (b - r) / d + 2 : (r - v) / d + 4;
  return h * 60;
};

describe('la teinte d’une voie', () => {
  it('s’éclaircit du grave vers l’aigu', () => {
    const clartes = Array.from({ length: NB_VOIES }, (_, v) => clarte(couleurVoie('#6fd3ff', v)));
    expect(clartes[NB_VOIES - 1] as number).toBeGreaterThan(clartes[0] as number);
  });

  it('donne quatre teintes distinctes, et pas quatre nuances', () => {
    // C'est le point : à trois notes par seconde, on regarde la ligne de frappe
    // et non les colonnes. Quatre variantes d'un même rose ne se distinguent
    // plus du coin de l'œil ; quatre teintes, si.
    const teintes = Array.from({ length: NB_VOIES }, (_, v) => teinteDe(couleurVoie('#ff2e88', v)));
    for (let i = 1; i < teintes.length; i += 1) {
      const ecart = Math.abs((teintes[i] as number) - (teintes[i - 1] as number));
      expect(Math.min(ecart, 360 - ecart)).toBeGreaterThan(8);
    }
  });

  it('reste dans la famille de couleur du morceau', () => {
    // La rotation est bornée : un morceau rose doit rester reconnaissable comme
    // rose sur ses quatre voies, sinon la cartouche et la piste ne se
    // répondent plus.
    const base = teinteDe('rgba(255, 46, 136, 1)');
    for (let v = 0; v < NB_VOIES; v += 1) {
      const ecart = Math.abs(teinteDe(couleurVoie('#ff2e88', v)) - base);
      expect(Math.min(ecart, 360 - ecart)).toBeLessThan(40);
    }
  });

  it('reste dans les octets, même sur une couleur déjà claire', () => {
    // Le facteur d'éclaircissement dépasse 1 pour les voies du haut : sans
    // borne, une couleur claire déborderait et le navigateur ignorerait la
    // règle entière, laissant la note invisible.
    for (let v = 0; v < NB_VOIES; v += 1) {
      for (const c of canaux(couleurVoie('#ffffff', v))) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(255);
      }
    }
  });

  it('garde la couleur du morceau reconnaissable', () => {
    // Le bleu doit rester bleu sur les quatre voies : c'est la couleur de la
    // cartouche, et le joueur doit reconnaître le morceau à l'écran.
    for (let v = 0; v < NB_VOIES; v += 1) {
      const [r, , b] = canaux(couleurVoie('#6fd3ff', v));
      expect(b as number).toBeGreaterThan(r as number);
    }
  });

  it('accepte une transparence sans toucher aux canaux', () => {
    expect(canaux(couleurVoie('#6fd3ff', 2, 0.3))).toEqual(canaux(couleurVoie('#6fd3ff', 2)));
    expect(couleurVoie('#6fd3ff', 2, 0.3)).toMatch(/0\.3\)$/);
  });
});

describe('la ligne de frappe', () => {
  it('se tient dans le tiers bas, là où va le pouce', () => {
    // La leçon de `docs/mobile.md` : le pouce atteint confortablement le tiers
    // bas de l'écran, et rien d'autre.
    expect(LIGNE).toBeGreaterThan(0.66);
    expect(LIGNE).toBeLessThan(0.9);
  });
});

describe('la cicatrice d’une note manquée', () => {
  it('est visible juste après la manque, effacée après deux secondes', () => {
    expect(cicatriseA(0, 0)).toBeGreaterThan(0);
    expect(cicatriseA(0, 2.1)).toBe(0);
  });

  it('s’efface régulièrement, sans revenir', () => {
    expect(cicatriseA(0, 1)).toBeLessThan(cicatriseA(0, 0.5));
    // Une cicatrice qui n'a pas encore eu lieu ne se dessine pas.
    expect(cicatriseA(5, 1)).toBe(0);
  });
});

describe('l’affaissement de l’onde après une manque', () => {
  it('vaut 1 (plein) sans manque récente', () => {
    expect(affaissementDe(null)).toBe(1);
  });

  it('vaut proche de 0 juste après une manque, remonte après un tiers de seconde', () => {
    expect(affaissementDe(0, 0)).toBeLessThan(0.3);
    expect(affaissementDe(0, 0.4)).toBe(1);
  });
});

describe('la respiration de la ligne de frappe', () => {
  it('est plus forte sur le premier temps de la mesure', () => {
    // `pulsation` à 0 : début de mesure. À 0.5 : milieu.
    expect(intensiteRespirationDe(0)).toBeGreaterThan(intensiteRespirationDe(0.5));
  });

  it('retombe au repos juste avant le temps suivant', () => {
    expect(intensiteRespirationDe(0.99)).toBeLessThan(intensiteRespirationDe(0.5));
  });
});

describe('la secousse d’une rafale', () => {
  it('ne dépasse jamais deux pixels', () => {
    for (let t = 0; t < 1; t += 0.05) {
      const [dx, dy] = secousseDe(t);
      expect(Math.abs(dx)).toBeLessThanOrEqual(2);
      expect(Math.abs(dy)).toBeLessThanOrEqual(2);
    }
  });

  it('bouge : deux instants voisins ne donnent pas le même décalage', () => {
    expect(secousseDe(0.4)).not.toEqual(secousseDe(0.41));
  });
});
