/**
 * Ce que doivent respecter les morceaux eux-mêmes.
 *
 * Ces tests ne jugent pas si un morceau est beau — personne ne peut l'écrire —
 * mais ils attrapent tout ce qui, dans une partition, casse le jeu sans faire
 * de bruit : une piste plus courte que les autres, une note hors de portée d'un
 * oscillateur, une mélodie dont la moitié tombe dans une seule voie, un morceau
 * si dense qu'il demande six frappes par seconde.
 */

import { describe, expect, it } from 'vitest';

import { dureeDe, instantDe, secondesParPas } from '../partition.js';
import { DIFFICULTE, NB_VOIES, repartir, tableDesVoies, voieDe } from '../voies.js';
import { REPERTOIRE, morceauDe } from './index.js';

describe('le répertoire', () => {
  it('ne propose que des morceaux d’identifiant distinct', () => {
    expect(REPERTOIRE.length).toBeGreaterThanOrEqual(3);
    expect(new Set(REPERTOIRE.map((m) => m.id)).size).toBe(REPERTOIRE.length);
  });

  it('se retrouve par identifiant', () => {
    expect(morceauDe('veilleuse')?.titre).toBe('Veilleuse');
    expect(morceauDe('rien')).toBeUndefined();
  });

  it('monte en tempo, dans l’ordre de la liste', () => {
    // L'ordre est une pente, pas un classement : il doit s'entendre.
    for (let i = 1; i < REPERTOIRE.length; i += 1) {
      expect((REPERTOIRE[i] as { tempoBpm: number }).tempoBpm)
        .toBeGreaterThan((REPERTOIRE[i - 1] as { tempoBpm: number }).tempoBpm);
    }
  });
});

describe.each(REPERTOIRE.map((m) => [m.id, m] as const))('%s', (_id, m) => {
  it('dure entre quarante secondes et deux minutes', () => {
    // Plus court, on n'a pas le temps d'entrer dedans ; plus long, on ne le
    // rejoue pas pour améliorer son rang, et tout le jeu tient là-dedans.
    const duree = dureeDe(m);
    expect(duree).toBeGreaterThan(40);
    expect(duree).toBeLessThan(120);
  });

  it('garde ses notes dans une étendue qu’un haut-parleur rend', () => {
    // En dessous de `c1` un téléphone ne sort rien, au-dessus de `c7` cela
    // devient un sifflement. Une note hors bande ne fait pas de bruit — elle
    // fait un trou, et l'on cherche longtemps pourquoi.
    const toutes = [m.melodie, ...m.accompagnement].flatMap((p) => p.notes);
    for (const n of toutes) {
      expect(n.midi, `${m.id} : note ${n.midi} au pas ${n.pas}`).toBeGreaterThanOrEqual(24);
      expect(n.midi).toBeLessThanOrEqual(96);
    }
  });

  it('occupe ses quatre voies, et aucune ne prend la moitié de la mélodie', () => {
    // Une mélodie qui tomberait aux trois quarts dans une seule colonne se
    // jouerait d'un doigt et ne dessinerait plus rien.
    const table = tableDesVoies(m);
    const parVoie = new Array<number>(NB_VOIES).fill(0);
    for (const n of m.melodie.notes) {
      const voie = voieDe(n.midi, table);
      parVoie[voie] = (parVoie[voie] ?? 0) + 1;
    }

    expect(parVoie.filter((n) => n > 0)).toHaveLength(NB_VOIES);
    const total = m.melodie.notes.length;
    for (const [voie, n] of parVoie.entries()) {
      expect(n / total, `${m.id} : voie ${voie} prend ${Math.round((n / total) * 100)} %`)
        .toBeLessThan(0.5);
    }
  });

  it('ne demande jamais plus de dix frappes dans une même seconde', () => {
    // Compté sur une fenêtre glissante et non sur l'écart entre deux notes :
    // deux doubles-croches à 152 sont séparées de 99 ms, ce qui est parfaitement
    // jouable en pointe. Ce qui ne l'est pas, c'est de tenir cette cadence — et
    // c'est la densité soutenue qui le dit.
    const instants = repartir(m, DIFFICULTE.DIFFICILE).aJouer.map((n) => n.instant);
    let debut = 0;
    for (let fin = 0; fin < instants.length; fin += 1) {
      while ((instants[fin] as number) - (instants[debut] as number) > 1) debut += 1;
      const densite = fin - debut + 1;
      expect(densite, `${m.id} : ${densite} frappes autour de ${instants[fin]?.toFixed(1)} s`)
        .toBeLessThanOrEqual(10);
    }
  });

  it('laisse le temps de se placer avant la première note', () => {
    const { aJouer } = repartir(m, DIFFICULTE.DIFFICILE);
    const premiere = (aJouer[0] as { instant: number }).instant;
    // Une anticipation entière au moins, sinon la première note entre déjà
    // tombée.
    expect(premiere).toBeGreaterThan(2);
  });

  it('donne au mode facile une charge tenable, et au difficile une vraie charge', () => {
    const parSeconde = (d: Parameters<typeof repartir>[1]) =>
      repartir(m, d).aJouer.length / dureeDe(m);
    expect(parSeconde(DIFFICULTE.FACILE)).toBeLessThan(2.2);
    expect(parSeconde(DIFFICULTE.DIFFICILE)).toBeGreaterThan(1);
  });

  it('place chaque note sur la grille, sans dérive de virgule flottante', () => {
    // Les instants viennent d'une multiplication par la durée d'un pas ; ils
    // doivent retomber exactement sur les multiples de cette durée, sinon le
    // jugement dérive à mesure que le morceau avance.
    const pas = secondesParPas(m);
    for (const n of m.melodie.notes) {
      expect(instantDe(m, n.pas) / pas).toBeCloseTo(n.pas, 9);
    }
  });
});
