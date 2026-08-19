import { describe, expect, it } from 'vitest';

import {
  DECALAGE_MAX, DECALAGE_MIN, ECART_ABERRANT, FRAPPES_MINIMUM, SANS_CALIBRATION,
  calibrer, corriger, median,
} from './calibration.js';

describe('la médiane', () => {
  it('prend la valeur du milieu, et la moyenne des deux au besoin', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('vaut zéro sur rien, plutôt que NaN', () => {
    expect(median([])).toBe(0);
  });
});

describe('le réglage de latence', () => {
  it('rend le décalage commun d’une série régulière', () => {
    const ecarts = [0.11, 0.09, 0.1, 0.1, 0.12, 0.08];
    expect(calibrer(ecarts).decalage).toBeCloseTo(0.1, 6);
  });

  it('ne bouge pas pour une frappe distraite au milieu', () => {
    // Le point de tout le fichier. La moyenne de cette série vaut 0,133 — soit
    // une fenêtre entière de jugement d'écart — et le réglage serait pire que
    // pas de réglage du tout.
    const ecarts = [0.1, 0.1, 0.1, 0.1, 0.1, 0.2];
    expect(calibrer(ecarts).decalage).toBeCloseTo(0.1, 6);
    const moyenne = ecarts.reduce((s, e) => s + e, 0) / ecarts.length;
    expect(moyenne).toBeGreaterThan(0.11);
  });

  it('écarte ce qui visait un autre temps', () => {
    const ecarts = [0.05, 0.05, 0.05, 0.05, 0.05, 0.9, -0.8];
    const c = calibrer(ecarts);
    expect(c.retenues).toBe(5);
    expect(c.decalage).toBeCloseTo(0.05, 6);
  });

  it('refuse de régler quoi que ce soit sur trop peu de frappes', () => {
    // Un mauvais réglage est pire que pas de réglage : il est invisible, et
    // l'on ne le remet pas en cause.
    const trop_peu = Array(FRAPPES_MINIMUM - 1).fill(0.1);
    expect(calibrer(trop_peu)).toEqual(SANS_CALIBRATION);
  });

  it('refuse une série entière trop décalée, plutôt que de la corriger en silence', () => {
    // 0,28 s de latence médiane : chaque frappe passe le filtre des aberrantes,
    // mais la série sort des bornes du réglage. Une latence pareille rend le
    // jeu injouable de toute façon, et mieux vaut le dire que le masquer.
    const enorme = Array(8).fill(ECART_ABERRANT - 0.02);
    expect(calibrer(enorme).decalage).toBe(0);
  });

  it('a des bornes plus serrées que son filtre, sans quoi elles ne serviraient à rien', () => {
    // Si les bornes étaient plus larges que le filtre, la médiane des valeurs
    // retenues ne pourrait jamais les franchir : le contrôle serait du code
    // mort, et personne ne s'en apercevrait.
    expect(DECALAGE_MAX).toBeLessThan(ECART_ABERRANT);
    expect(DECALAGE_MIN).toBeGreaterThan(-ECART_ABERRANT);
  });

  it('mesure la régularité à part de la justesse', () => {
    const regulier = calibrer(Array(8).fill(0.1));
    const errant = calibrer([0.02, 0.18, 0.03, 0.17, 0.1, 0.1, 0.05, 0.15]);
    expect(regulier.dispersion).toBeCloseTo(0, 9);
    expect(errant.dispersion).toBeGreaterThan(0.05);
    // Les deux joueurs ont la même latence médiane ; l'un est régulier, l'autre
    // non, et c'est une information différente.
    expect(errant.decalage).toBeCloseTo(regulier.decalage, 2);
  });
});

describe('l’application du réglage', () => {
  it('retranche le décalage de l’instant frappé', () => {
    const c = calibrer(Array(8).fill(0.08));
    expect(corriger(10, c)).toBeCloseTo(9.92, 6);
  });

  it('ne touche à rien sans calibration', () => {
    expect(corriger(10, SANS_CALIBRATION)).toBe(10);
  });
});
