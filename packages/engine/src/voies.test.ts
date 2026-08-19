import { describe, expect, it } from 'vitest';

import { lireNotes } from './notation.js';
import { TIMBRE, instantDe, type Morceau } from './partition.js';
import {
  DIFFICULTE, NB_VOIES, PAS_TENUE_MIN, auJoueur, hauteursDe, repartir, tableDesVoies,
  voieDe,
} from './voies.js';

/** Un morceau d'essai : une gamme montante en double-croches sur deux mesures. */
const morceau = (melodie: string): Morceau => ({
  id: 'essai', titre: 'Essai', sousTitre: '', tempoBpm: 120,
  pasParTemps: 4, tempsParMesure: 4,
  melodie: {
    timbre: TIMBRE.PULSE, volume: 1,
    notes: lireNotes(melodie, { pasParMesure: 16, nom: 'melodie' }),
  },
  accompagnement: [], batterie: [], couleur: '#ffffff',
});

const GAMME = 'c4 d4 e4 f4 g4 a4 b4 c5 d5 e5 f5 g5 a5 b5 c6 d6';

describe('la voie d’une hauteur', () => {
  it('range les graves à gauche et les aiguës à droite', () => {
    const m = morceau(GAMME);
    const table = tableDesVoies(m);
    const hauteurs = hauteursDe(m);
    expect(voieDe(hauteurs[0] as number, table)).toBe(0);
    expect(voieDe(hauteurs[hauteurs.length - 1] as number, table)).toBe(NB_VOIES - 1);
  });

  it('ne saute jamais de voie entre deux hauteurs voisines', () => {
    // La piste doit dessiner la mélodie : un demi-ton ne peut pas traverser
    // l'écran, sinon le mouvement vu ne dit plus rien du mouvement entendu.
    const m = morceau(GAMME);
    const table = tableDesVoies(m);
    const hauteurs = hauteursDe(m);
    for (let i = 1; i < hauteurs.length; i += 1) {
      const saut = voieDe(hauteurs[i] as number, table) - voieDe(hauteurs[i - 1] as number, table);
      expect(saut, `de ${hauteurs[i - 1]} à ${hauteurs[i]}`).toBeLessThanOrEqual(1);
      expect(saut).toBeGreaterThanOrEqual(0);
    }
  });

  it('occupe les quatre voies dès qu’il y a quatre hauteurs', () => {
    const table = tableDesVoies(morceau(GAMME));
    expect(new Set(table.values()).size).toBe(NB_VOIES);
  });

  it('répartit par rang et non par étendue en demi-tons', () => {
    // Trois notes serrées et une à deux octaves : une découpe linéaire mettrait
    // les trois premières dans la même voie et laisserait deux voies vides.
    const serre = morceau('c4 d4 e4 c6 . . . . . . . . . . . .');
    const table = tableDesVoies(serre);
    expect(hauteursDe(serre).map((h) => voieDe(h, table))).toEqual([0, 1, 2, 3]);
  });

  it('laisse les voies du haut vides quand le morceau a moins de quatre hauteurs', () => {
    // Y forcer une note inventerait un mouvement que la musique ne fait pas.
    const deux = morceau('c4 g4 c4 g4 . . . . . . . . . . . .');
    const table = tableDesVoies(deux);
    expect(hauteursDe(deux).map((h) => voieDe(h, table))).toEqual([0, 1]);
  });

  it('équilibre le nombre de notes, et pas le nombre de hauteurs', () => {
    // Le do revient sans arrêt, les autres une fois. Une découpe qui compterait
    // les hauteurs mettrait le do seul dans la voie 0 avec les trois quarts des
    // notes du morceau ; celle-ci le sépare de ses voisines.
    const penche = morceau('c4 c4 c4 c4 c4 c4 c4 c4 c4 c4 d4 e4 f4 g4 a4 b4');
    const table = tableDesVoies(penche);
    const parVoie = new Array<number>(NB_VOIES).fill(0);
    for (const n of penche.melodie.notes) {
      const voie = voieDe(n.midi, table);
      parVoie[voie] = (parVoie[voie] ?? 0) + 1;
    }
    expect(parVoie.filter((n) => n > 0).length).toBeGreaterThan(1);
    expect(Math.max(...parVoie)).toBeLessThan(penche.melodie.notes.length);
  });
});

describe('le partage entre le joueur et la machine', () => {
  it('ne donne que les temps en facile', () => {
    // pasParTemps = 4 : les pas 0, 4, 8, 12 sont les temps.
    for (const pas of [0, 4, 8, 12]) expect(auJoueur(pas, 4, DIFFICULTE.FACILE)).toBe(true);
    for (const pas of [1, 2, 3, 5, 6, 7]) expect(auJoueur(pas, 4, DIFFICULTE.FACILE)).toBe(false);
  });

  it('ajoute les demi-temps en normal', () => {
    expect(auJoueur(2, 4, DIFFICULTE.NORMAL)).toBe(true);
    expect(auJoueur(1, 4, DIFFICULTE.NORMAL)).toBe(false);
  });

  it('donne tout en difficile', () => {
    for (let pas = 0; pas < 16; pas += 1) expect(auJoueur(pas, 4, DIFFICULTE.DIFFICILE)).toBe(true);
  });

  it('rend la mélodie entière quelle que soit la difficulté', () => {
    // C'est le cœur du jeu : ce que le joueur ne prend pas, la machine le joue.
    // On ne joue jamais une version appauvrie du morceau.
    const m = morceau(GAMME);
    for (const d of [DIFFICULTE.FACILE, DIFFICULTE.NORMAL, DIFFICULTE.DIFFICILE]) {
      const { aJouer, machine } = repartir(m, d);
      const rendues = [...aJouer.map((n) => n.note), ...machine].sort((a, b) => a.pas - b.pas);
      expect(rendues, d).toEqual([...m.melodie.notes].sort((a, b) => a.pas - b.pas));
    }
  });

  it('donne strictement plus de notes à mesure que la difficulté monte', () => {
    const m = morceau(GAMME);
    const combien = (d: Parameters<typeof repartir>[1]) => repartir(m, d).aJouer.length;
    expect(combien(DIFFICULTE.FACILE)).toBeLessThan(combien(DIFFICULTE.NORMAL));
    expect(combien(DIFFICULTE.NORMAL)).toBeLessThan(combien(DIFFICULTE.DIFFICILE));
  });

  it('laisse la machine muette en difficile', () => {
    expect(repartir(morceau(GAMME), DIFFICULTE.DIFFICILE).machine).toEqual([]);
  });

  it('marque comme tenue toute note assez longue, et pas les autres', () => {
    // `c4 - - -` dure quatre pas : c'est une tenue. `c4` seul n'en est pas une.
    const m = morceau('c4 - - - e4 . g4 . a4 - - . b4 . c5 .');
    const { aJouer } = repartir(m, DIFFICULTE.DIFFICILE);
    const tenues = aJouer.filter((n) => n.tenue).map((n) => n.note.duree);
    expect(tenues).toEqual([4, 3]);
    expect(aJouer.filter((n) => !n.tenue).every((n) => n.note.duree < PAS_TENUE_MIN)).toBe(true);
  });

  it('fait finir la tenue là où la note s’arrête, et pas ailleurs', () => {
    // Tenir jusqu'au bout doit rendre exactement la phrase composée : la queue
    // s'arrête donc à la durée écrite, celle que la machine jouerait.
    const m = morceau('c4 - - - . . . . . . . . . . . .');
    const [note] = repartir(m, DIFFICULTE.DIFFICILE).aJouer;
    expect(note?.fin).toBeCloseTo(instantDe(m, 4), 9);
  });

  it('donne une fin égale à l’instant pour une frappe simple', () => {
    // Le rendu et le curseur lisent `fin` sans se demander s'il y a une queue.
    const m = morceau('c4 . e4 . g4 . a4 . b4 . c5 . d5 . e5 .');
    for (const n of repartir(m, DIFFICULTE.DIFFICILE).aJouer) {
      expect(n.fin).toBe(n.instant);
    }
  });

  it('rend les notes du joueur dans l’ordre du temps', () => {
    // Tout le jugement en dépend : `viser` et `echues` s'arrêtent au premier
    // élément hors fenêtre.
    const { aJouer } = repartir(morceau(GAMME), DIFFICULTE.DIFFICILE);
    for (let i = 1; i < aJouer.length; i += 1) {
      expect((aJouer[i] as { instant: number }).instant)
        .toBeGreaterThanOrEqual((aJouer[i - 1] as { instant: number }).instant);
    }
  });
});
