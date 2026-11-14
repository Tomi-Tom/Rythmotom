import { describe, expect, it } from 'vitest';

import {
  DECALAGE_MAX, DECALAGE_MIN, ECART_ABERRANT, ECART_SORTIE, FRAPPES_MINIMUM, REFUS,
  SANS_CALIBRATION, calibrer, corriger, median, suivreLaSortie,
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
    const c = calibrer(trop_peu);
    expect(c.decalage).toBe(0);
    expect(c.retenues).toBe(0);
  });

  it('refuse une série entière trop décalée, plutôt que de la corriger en silence', () => {
    // 0,28 s de latence médiane : chaque frappe passe le filtre des aberrantes,
    // mais la série sort des bornes du réglage. Une latence pareille rend le
    // jeu injouable de toute façon, et mieux vaut le dire que le masquer.
    const enorme = Array(8).fill(ECART_ABERRANT - 0.02);
    expect(calibrer(enorme).decalage).toBe(0);
    expect(calibrer(enorme).retenues).toBe(0);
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

describe('la raison d’un refus', () => {
  // L'écran disait « trop peu de frappes retenues » au joueur qui en avait
  // tapé huit, parce que sa sortie audio avait 280 ms de retard (audit, P3-17).
  // Le joueur ne peut rien corriger sans savoir ce qui ne va pas.

  it('dit qu’il manque des frappes quand il en manque', () => {
    const c = calibrer([0.1, 0.1, 0.1]);
    expect(c.refus).toBe(REFUS.TROP_PEU);
    expect(c.retenues).toBe(0);
  });

  it('compte les frappes écartées dans le « trop peu »', () => {
    // Huit frappes, dont cinq visaient un autre temps : il en reste trois.
    const c = calibrer([0.1, 0.1, 0.1, 0.9, 0.9, -0.8, -0.8, 0.7]);
    expect(c.refus).toBe(REFUS.TROP_PEU);
  });

  it('dit que la sortie est trop lente, et de combien, quand elle l’est', () => {
    const c = calibrer(Array(8).fill(0.28));
    expect(c.refus).toBe(REFUS.HORS_BORNES);
    expect(c.decalage).toBe(0);
    // La médiane mesurée reste lisible : l'écran peut dire « 280 ms ».
    expect(c.mediane).toBeCloseTo(0.28, 6);
  });

  it('ne dit rien quand tout va bien', () => {
    const c = calibrer(Array(8).fill(0.1));
    expect(c.refus).toBeNull();
    expect(c.mediane).toBeCloseTo(0.1, 6);
  });

  it('reste un réglage utilisable tel quel par l’ancien appelant', () => {
    // L'écran de calibration teste `retenues === 0` : cela doit rester vrai
    // pour tout refus, et le réglage rendu doit valoir « aucun réglage ».
    for (const ecarts of [[0.1], Array(8).fill(0.28)]) {
      const c = calibrer(ecarts);
      expect(c.retenues).toBe(0);
      expect(corriger(10, c)).toBe(10);
    }
  });
});

describe('le réglage suit la sortie audio', () => {
  // Le réglage était rangé une fois pour toutes : passer des haut-parleurs à
  // un casque sans fil laissait l'ancien en place sans un mot (audit, P3-18).

  it('retient la latence de sortie annoncée au moment du réglage', () => {
    expect(calibrer(Array(8).fill(0.1), 0.04).sortie).toBe(0.04);
    expect(calibrer(Array(8).fill(0.1)).sortie).toBeUndefined();
  });

  it('ajoute la différence quand la sortie a changé', () => {
    const c = calibrer(Array(8).fill(0.06), 0.02);
    const suivi = suivreLaSortie(c, 0.17);
    expect(suivi.ajout).toBeCloseTo(0.15, 6);
    expect(suivi.calibration.decalage).toBeCloseTo(0.21, 6);
    expect(suivi.calibration.sortie).toBe(0.17);
  });

  it('ne bouge pas pour un écart sous le seuil', () => {
    // La latence annoncée flotte de quelques millisecondes d'une partie à
    // l'autre ; la suivre ferait danser le réglage pour rien.
    const c = calibrer(Array(8).fill(0.06), 0.04);
    const suivi = suivreLaSortie(c, 0.04 + ECART_SORTIE - 0.001);
    expect(suivi.ajout).toBe(0);
    expect(suivi.calibration).toBe(c);
  });

  it('ne fait rien sans repère', () => {
    // Un réglage d'avant cette version, sans calibration, ou un navigateur qui
    // n'annonce pas sa latence : on ne devine pas.
    const ancien = calibrer(Array(8).fill(0.06));
    expect(suivreLaSortie(ancien, 0.2).ajout).toBe(0);
    expect(suivreLaSortie(SANS_CALIBRATION, 0.2).ajout).toBe(0);
    expect(suivreLaSortie(calibrer(Array(8).fill(0.06), 0.02), undefined).ajout).toBe(0);
  });

  it('reste dans les bornes du réglage, et le dit', () => {
    const c = calibrer(Array(8).fill(0.2), 0.02);
    const suivi = suivreLaSortie(c, 0.25);
    expect(suivi.calibration.decalage).toBe(DECALAGE_MAX);
    expect(suivi.ajout).toBeCloseTo(DECALAGE_MAX - 0.2, 6);
    expect(suivi.borne).toBe(true);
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
