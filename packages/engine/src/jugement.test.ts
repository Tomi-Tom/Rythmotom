import { describe, expect, it } from 'vitest';

import { FENETRE, FENETRE_QUEUE, VERDICT, echues, juger, jugerQueue, viser } from './jugement.js';
import type { NoteDeVoie } from './voies.js';

/** Une note de voie, réduite à ce que le jugement regarde. */
const n = (voie: number, instant: number): NoteDeVoie => ({
  note: { pas: 0, duree: 1, midi: 60 }, voie, instant, fin: instant, tenue: false,
});

describe('le verdict d’un écart', () => {
  it('donne parfait dans les deux sens, à la milliseconde près du seuil', () => {
    expect(juger(0)).toBe(VERDICT.PARFAIT);
    expect(juger(FENETRE.PARFAIT)).toBe(VERDICT.PARFAIT);
    expect(juger(-FENETRE.PARFAIT)).toBe(VERDICT.PARFAIT);
  });

  it('traite l’avance et le retard exactement pareil', () => {
    // Un jeu qui pardonne davantage d'un côté apprend à jouer faux de ce côté.
    for (const e of [0.05, 0.1, 0.2]) expect(juger(e)).toBe(juger(-e));
  });

  it('descend les trois marches puis sort de la fenêtre', () => {
    expect(juger(0.05)).toBe(VERDICT.BIEN);
    expect(juger(0.1)).toBe(VERDICT.PASSABLE);
    expect(juger(FENETRE.PASSABLE + 0.001)).toBe(VERDICT.DANS_LE_VIDE);
  });
});

describe('la note visée par une frappe', () => {
  const notes = [n(0, 1), n(1, 1.02), n(0, 1.5), n(0, 3)];

  it('ne regarde que la voie frappée', () => {
    expect(viser(notes, new Set(), 1, 1.02)).toBe(1);
    expect(viser(notes, new Set(), 2, 1.02)).toBeNull();
  });

  it('prend la plus ancienne note encore dans sa fenêtre, pas la plus proche', () => {
    // Deux notes de la même voie à 99 ms (Orage sec, EXP). Un joueur en retard
    // de 50 ms est à 49 ms de la seconde : la règle « la plus proche » la lui
    // donnait, la première passait ratée et la frappe suivante tombait dans
    // le vide. Une note perdue pour un joueur qui ne fait que des « bien ».
    const serrees = [n(0, 1), n(0, 1.099)];
    expect(viser(serrees, new Set(), 0, 1.05)).toBe(0);
    expect(viser(serrees, new Set([0]), 0, 1.149)).toBe(1);
    expect(viser(serrees, new Set(), 0, 1.01)).toBe(0);
  });

  it('ne perd aucune note pour un joueur en retard constant, jusqu’au « passable »', () => {
    // Le même morceau joué avec 64 ms puis 100 ms de retard : chaque frappe
    // doit prendre sa propre note, quelle que soit la note suivante.
    const rafale = [n(0, 1), n(0, 1.099), n(0, 1.198), n(1, 1.2), n(0, 1.3), n(0, 1.39)];
    for (const retard of [0.05, 0.064, 0.1, 0.129]) {
      const jugees = new Set<number>();
      for (const [i, note] of rafale.entries()) {
        const visee = viser(rafale, jugees, note.voie, note.instant + retard);
        expect(visee).toBe(i);
        if (visee !== null) jugees.add(visee);
      }
    }
  });

  it('laisse une frappe en avance prendre la note suivante quand la première est jugée', () => {
    // L'inquiétude d'origine : donner la plus ancienne ferait payer une avance
    // qu'on n'a pas prise. Une fois la première jugée, la frappe en avance sur
    // la seconde la trouve, comme avant.
    const serrees = [n(0, 1), n(0, 1.09)];
    expect(viser(serrees, new Set([0]), 0, 1.03)).toBe(1);
  });

  it('ignore ce qui a déjà été jugé', () => {
    expect(viser(notes, new Set([0]), 0, 1)).toBeNull();
  });

  it('rend rien quand la frappe part dans le vide', () => {
    expect(viser(notes, new Set(), 0, 2.2)).toBeNull();
  });

  it('accepte jusqu’au bord de la fenêtre, et pas au-delà', () => {
    expect(viser([n(0, 1)], new Set(), 0, 1 + FENETRE.PASSABLE)).toBe(0);
    expect(viser([n(0, 1)], new Set(), 0, 1 + FENETRE.PASSABLE + 0.001)).toBeNull();
  });
});

describe('la queue d’une tenue', () => {
  it('accepte un relâchement à l’heure ou tardif', () => {
    expect(jugerQueue(10, 10)).toBe(VERDICT.TENUE);
    // Tenir au-delà ne coûte rien : la note est acquise, et exiger de lâcher à
    // l'instant juste ajouterait une seconde attaque là où la musique n'en
    // demande pas.
    expect(jugerQueue(10, 12)).toBe(VERDICT.TENUE);
  });

  it('pardonne un relâchement légèrement anticipé', () => {
    // Relâcher est un geste passif : la main le fait toujours un peu avant que
    // l'esprit ne le décide.
    expect(jugerQueue(10, 10 - FENETRE_QUEUE + 0.01)).toBe(VERDICT.TENUE);
  });

  it('refuse au-delà de la fenêtre', () => {
    expect(jugerQueue(10, 10 - FENETRE_QUEUE - 0.01)).toBe(VERDICT.LACHEE);
    expect(jugerQueue(10, 8)).toBe(VERDICT.LACHEE);
  });

  it('est plus indulgent que la fenêtre de frappe, et c’est voulu', () => {
    expect(FENETRE_QUEUE).toBeGreaterThan(FENETRE.PASSABLE);
  });
});

describe('les notes échues', () => {
  const notes = [n(0, 1), n(1, 2), n(0, 3)];

  it('ne rend rien tant que la fenêtre n’est pas refermée', () => {
    expect(echues(notes, new Set(), 1 + FENETRE.PASSABLE)).toEqual([]);
  });

  it('rend la note dès que sa fenêtre est passée', () => {
    expect(echues(notes, new Set(), 1.2)).toEqual([0]);
  });

  it('ne rend pas une note déjà jugée', () => {
    // La première a été frappée : elle ne doit pas ressortir comme manquée,
    // sans quoi le joueur perdrait sa série sur une note qu'il a eue.
    expect(echues(notes, new Set([0]), 2.5)).toEqual([1]);
    expect(echues(notes, new Set([0, 1]), 2.5)).toEqual([]);
  });

  it('rend toutes celles qu’un long silence a laissées passer', () => {
    // Un onglet mis en arrière-plan puis rendu : trois notes d'un coup.
    expect(echues(notes, new Set(), 99)).toEqual([0, 1, 2]);
  });
});
