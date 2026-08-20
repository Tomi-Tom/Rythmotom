/**
 * L'édition d'une carte.
 *
 * Ce qui compte ici tient en une phrase : **ce qu'on exporte doit revenir
 * intact**. Un éditeur dont le fichier ne se relit pas ne sert à rien, et le
 * défaut ne se verrait qu'au moment de rouvrir un travail de deux heures.
 */

import { describe, expect, it } from 'vitest';

import { DIFFICULTE, NB_VOIES, lireCarteJSON } from '@rythmotom/engine';

import {
  allonger, basculer, dernierPas, depuisCarte, instantDu, noteA, versFichier, versNotes,
  vider, type Chantier,
} from './edition.js';

const neuf = (): Chantier => ({
  id: 'essai',
  titre: 'Essai',
  tempoBpm: 120,
  subdivision: 4,
  offset: 0.25,
  duree: 60,
  difficulte: DIFFICULTE.DIFFICILE,
  notes: [],
});

describe('poser et retirer', () => {
  it('bascule sur la même case', () => {
    // Un seul geste fait les deux : c'est ce qu'on attend d'une grille, et cela
    // évite un mode « gomme » dont il faudrait se souvenir.
    const un = basculer(neuf(), 8, 2);
    expect(noteA(un, 8, 2)).toBeDefined();
    expect(noteA(basculer(un, 8, 2), 8, 2)).toBeUndefined();
  });

  it('refuse une voie qui n’existe pas', () => {
    expect(basculer(neuf(), 8, NB_VOIES).notes).toHaveLength(0);
    expect(basculer(neuf(), 8, -1).notes).toHaveLength(0);
  });

  it('accepte deux voies sur le même pas — c’est une double', () => {
    const c = basculer(basculer(neuf(), 8, 0), 8, 3);
    expect(c.notes).toHaveLength(2);
    expect(versNotes(c).filter((n) => n.instant === instantDu(c, 8))).toHaveLength(2);
  });
});

describe('les tenues', () => {
  it('s’arrêtent avant la note suivante de leur voie', () => {
    /*
     * Une tenue qui recouvrirait la frappe d'après ne se jouerait pas : le
     * doigt est déjà posé. On s'arrête un pas avant, pour la respiration.
     */
    let c = basculer(neuf(), 0, 1);
    c = basculer(c, 6, 1);
    c = allonger(c, 0, 1, 20);
    expect(noteA(c, 0, 1)?.longueur).toBe(5);
  });

  it('ignorent les notes des autres voies', () => {
    let c = basculer(neuf(), 0, 1);
    c = basculer(c, 3, 2);
    c = allonger(c, 0, 1, 10);
    expect(noteA(c, 0, 1)?.longueur).toBe(10);
  });

  it('ne dépassent pas la fin du morceau', () => {
    const c = allonger(basculer(neuf(), 0, 0), 0, 0, 100_000);
    expect(noteA(c, 0, 0)?.longueur).toBeLessThanOrEqual(dernierPas(c));
  });

  it('se ramènent à zéro sans casser la note', () => {
    let c = allonger(basculer(neuf(), 4, 0), 4, 0, 8);
    c = allonger(c, 4, 0, 0);
    expect(noteA(c, 4, 0)?.longueur).toBe(0);
    expect(versNotes(c)[0]?.tenue).toBe(false);
  });
});

describe('le fichier exporté', () => {
  const rempli = (): Chantier => {
    let c = neuf();
    c = basculer(c, 0, 0);
    c = basculer(c, 4, 1);
    c = basculer(c, 4, 3);      // une double
    c = basculer(c, 12, 2);
    c = allonger(c, 12, 2, 6);  // une tenue
    return c;
  };

  it('revient intact après un aller-retour', () => {
    // Le test qui justifie tout le fichier : exporter, relire, et retrouver
    // exactement ce qu'on avait posé.
    const avant = rempli();
    const relu = depuisCarte(
      lireCarteJSON(JSON.parse(JSON.stringify(versFichier(avant))), NB_VOIES),
      DIFFICULTE.FACILE,
    );
    expect(relu.notes.length).toBe(avant.notes.length);
    for (const n of avant.notes) {
      expect(noteA(relu, n.pas, n.voie)?.longueur).toBe(n.longueur);
    }
  });

  it('garde le tempo, la grille et le décalage', () => {
    const avant = rempli();
    const relu = depuisCarte(lireCarteJSON(versFichier(avant), NB_VOIES), DIFFICULTE.FACILE);
    expect(relu.tempoBpm).toBe(avant.tempoBpm);
    expect(relu.subdivision).toBe(avant.subdivision);
    expect(relu.offset).toBeCloseTo(avant.offset, 3);
    expect(relu.duree).toBeCloseTo(avant.duree, 3);
  });

  it('se déclare écrit à la main, avec sa difficulté', () => {
    /*
     * Sans le marqueur, `repartirPiste` retaillerait la carte au premier
     * lancement — sculpture, figures, doubles ajoutées — et le travail serait
     * perdu sans que rien ne le signale.
     */
    const f = versFichier(rempli());
    expect(f.ecrite).toBe(true);
    expect(f.difficulte).toBe(DIFFICULTE.DIFFICILE);
  });

  it('n’écrit une fin que pour les tenues', () => {
    const f = versFichier(rempli());
    const tenue = f.notes.find((n) => n.p === 12);
    const simple = f.notes.find((n) => n.p === 0);
    expect(tenue?.f).toBeDefined();
    expect(simple?.f).toBeUndefined();
  });

  it('sort trié, comme le jugement l’attend', () => {
    let c = neuf();
    for (const p of [40, 3, 17, 8]) c = basculer(c, p, 0);
    const pas = versFichier(c).notes.map((n) => n.p);
    expect(pas).toEqual([...pas].sort((a, b) => a - b));
  });
});

describe('reprendre une carte', () => {
  it('convertit les tenues en longueur de pas', () => {
    const source = versFichier(allonger(basculer(neuf(), 0, 0), 0, 0, 7));
    const relu = depuisCarte(lireCarteJSON(source, NB_VOIES), DIFFICULTE.FACILE);
    expect(noteA(relu, 0, 0)?.longueur).toBe(7);
  });

  it('ne garde qu’une note par case', () => {
    /*
     * Une carte **mesurée** peut poser deux attaques sur la même case ;
     * l'éditeur n'en connaît qu'une, et la seconde serait invisible et
     * inatteignable — donc impossible à retirer.
     */
    const doublon = {
      id: 'x',
      tempoBpm: 120,
      subdivision: 4,
      offset: 0,
      duree: 10,
      notes: [
        { i: 0, p: 0, v: 1, force: 1 },
        { i: 0, p: 0, v: 1, force: 0.5 },
      ],
    };
    const relu = depuisCarte(lireCarteJSON(doublon, NB_VOIES), DIFFICULTE.FACILE);
    expect(relu.notes).toHaveLength(1);
  });

  it('prend la difficulté du fichier quand il en porte une', () => {
    const source = versFichier({ ...neuf(), difficulte: DIFFICULTE.NORMAL });
    expect(depuisCarte(lireCarteJSON(source, NB_VOIES), DIFFICULTE.FACILE).difficulte)
      .toBe(DIFFICULTE.NORMAL);
  });
});

describe('tout effacer', () => {
  it('ne garde aucune note mais garde le morceau', () => {
    const c = vider(basculer(basculer(neuf(), 0, 0), 8, 1));
    expect(c.notes).toHaveLength(0);
    expect(c.tempoBpm).toBe(120);
    expect(c.duree).toBe(60);
  });
});
