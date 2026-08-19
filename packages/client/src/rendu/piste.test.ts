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

import { couleurVoie, LIGNE } from './piste.js';

/** Les trois canaux d'un `rgba(...)`. */
const canaux = (css: string): number[] => {
  const m = /rgba\((\d+), (\d+), (\d+)/.exec(css);
  if (m === null) throw new Error(`pas une couleur : ${css}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};

const clarte = (css: string): number => canaux(css).reduce((s, c) => s + c, 0);

describe('la teinte d’une voie', () => {
  it('s’éclaircit du grave vers l’aigu', () => {
    const clartes = Array.from({ length: NB_VOIES }, (_, v) => clarte(couleurVoie('#6fd3ff', v)));
    for (let i = 1; i < clartes.length; i += 1) {
      expect(clartes[i] as number).toBeGreaterThan(clartes[i - 1] as number);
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
