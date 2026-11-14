/**
 * Ce que le stockage doit supporter sans casser le jeu.
 *
 * Tout est testé contre un `localStorage` de fortune plutôt que dans un vrai
 * navigateur : ce qui compte ici n'est pas que le navigateur sache écrire une
 * chaîne, c'est que **rien de ce qu'on peut y lire ne puisse rendre le jeu
 * injouable**. Une anticipation à `NaN` fait disparaître toutes les notes de
 * l'écran, et sans un message.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANTICIPATION_DEFAUT } from '@rythmotom/engine';

import {
  REGLAGES_DEFAUT, cleRecord, ecrireReglages, garderRecord, lireReglages,
} from './reglages.js';

/** Un stockage de fortune, qu'on peut aussi faire échouer à volonté. */
function poser(contenu: string | null, casse = false): void {
  const magasin = new Map<string, string>();
  if (contenu !== null) magasin.set('rythmotom.reglages.v1', contenu);
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (c: string) => magasin.get(c) ?? null,
      setItem: (c: string, v: string) => {
        if (casse) throw new Error('quota dépassé');
        magasin.set(c, v);
      },
    },
  });
}

beforeEach(() => {
  vi.unstubAllGlobals();
});

describe('la lecture', () => {
  it('rend les valeurs par défaut sur un stockage vide', () => {
    poser(null);
    expect(lireReglages()).toEqual(REGLAGES_DEFAUT);
  });

  it('relit ce qu’on a écrit', () => {
    poser(null);
    const voulu = { ...REGLAGES_DEFAUT, anticipation: 2 };
    ecrireReglages(voulu);
    expect(lireReglages().anticipation).toBe(2);
  });

  it('remplace une valeur hors bornes plutôt que de la propager', () => {
    // Une anticipation de 40 s laisse les notes immobiles en haut de l'écran ;
    // une de 0 les fait apparaître déjà tombées.
    poser(JSON.stringify({ anticipation: 40 }));
    const r = lireReglages();
    expect(r.anticipation).toBe(ANTICIPATION_DEFAUT);
  });

  it('survit à un JSON illisible', () => {
    poser('{ ceci n’est pas du json');
    expect(lireReglages()).toEqual(REGLAGES_DEFAUT);
  });

  it('survit à un contenu d’un autre type', () => {
    poser('"une chaîne"');
    expect(lireReglages()).toEqual(REGLAGES_DEFAUT);
  });

  it('refuse un NaN, qui passerait toutes les comparaisons', () => {
    // `NaN < min` est faux, `NaN > max` aussi : sans contrôle explicite de
    // finitude, une telle valeur traverse le garde-fou sans le déclencher.
    poser(JSON.stringify({ anticipation: null }));
    expect(lireReglages().anticipation).toBe(ANTICIPATION_DEFAUT);
  });

  it('ne range plus le volume : il vient de useVolume()', () => {
    // Le son est réglé une fois pour toute la collection, sous
    // `tombp.volume` : un second réglage ici le démentirait dès que le joueur
    // toucherait le bouton du cadre commun.
    poser(null);
    const r = lireReglages();
    expect(r).not.toHaveProperty('volume');
  });

  it('borne le décalage de calibration comme le moteur le fait', () => {
    poser(JSON.stringify({ calibration: { decalage: 5, retenues: 8, dispersion: 0 } }));
    expect(lireReglages().calibration.decalage).toBe(0);
  });
});

describe('l’écriture', () => {
  it('ne jette pas quand le stockage refuse', () => {
    // Navigation privée ou quota plein : perdre son réglage est désagréable, se
    // voir refuser une partie pour cela le serait davantage.
    poser(null, true);
    expect(() => ecrireReglages(REGLAGES_DEFAUT)).not.toThrow();
  });
});

describe('les records', () => {
  const trace = (points: number) => ({ points, precision: 0.9, rang: 'A' as const });

  it('range sous une clé qui distingue les difficultés', () => {
    expect(cleRecord('veilleuse', 'facile')).not.toBe(cleRecord('veilleuse', 'difficile'));
  });

  it('garde le meilleur, et rend le même objet quand il n’y a rien à changer', () => {
    const un = garderRecord(REGLAGES_DEFAUT, 'veilleuse', 'facile', trace(1000));
    const deux = garderRecord(un, 'veilleuse', 'facile', trace(500));
    // Identité et non égalité : c'est ce qui permet à l'appelant de savoir
    // qu'il n'y a pas eu de record, sans comparer les scores lui-même.
    expect(deux).toBe(un);

    const trois = garderRecord(un, 'veilleuse', 'facile', trace(2000));
    expect(trois).not.toBe(un);
    expect(trois.records[cleRecord('veilleuse', 'facile')]?.points).toBe(2000);
  });

  it('ne mélange pas les morceaux', () => {
    let r = garderRecord(REGLAGES_DEFAUT, 'veilleuse', 'facile', trace(1000));
    r = garderRecord(r, 'klaxon', 'facile', trace(10));
    expect(r.records[cleRecord('veilleuse', 'facile')]?.points).toBe(1000);
    expect(r.records[cleRecord('klaxon', 'facile')]?.points).toBe(10);
  });
});

describe('la sortie audio rangée avec le réglage', () => {
  it('survit à la relecture', () => {
    poser(JSON.stringify({ calibration: { decalage: 0.04, retenues: 8, dispersion: 0.01, sortie: 0.032 } }));
    expect(lireReglages().calibration.sortie).toBe(0.032);
  });
  it('est ignorée quand elle est absurde', () => {
    poser(JSON.stringify({ calibration: { decalage: 0.04, retenues: 8, dispersion: 0.01, sortie: -3 } }));
    expect(lireReglages().calibration.sortie).toBeUndefined();
  });
});

describe('le réglage « image »', () => {
  it('vaut 0 par défaut, et 0 sur un ancien réglage qui ne le connaissait pas', () => {
    poser(null);
    expect(lireReglages().image).toBe(0);
    poser(JSON.stringify({ anticipation: ANTICIPATION_DEFAUT }));
    expect(lireReglages().image).toBe(0);
  });
  it('se relit, en millisecondes, entre −60 et +60', () => {
    poser(JSON.stringify({ image: 25 }));
    expect(lireReglages().image).toBe(25);
    poser(JSON.stringify({ image: -60 }));
    expect(lireReglages().image).toBe(-60);
  });
  it('refuse une valeur hors bornes ou illisible', () => {
    poser(JSON.stringify({ image: 400 }));
    expect(lireReglages().image).toBe(0);
    poser(JSON.stringify({ image: 'tard' }));
    expect(lireReglages().image).toBe(0);
  });
});
