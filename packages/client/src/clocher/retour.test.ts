/**
 * Le retour d'une frappe : ce qui se décide sans navigateur.
 */
import { describe, expect, it } from 'vitest';

import { COMPTE_NEUF, VERDICT, compter, toutParfait } from '@rythmotom/engine';

import { MOTS, SALVE, couchantDe, franchitSalve, sansUneFausseNote, sensDe } from './retour.js';

describe('les mots du clocher', () => {
  it('nomme chaque verdict, sauf la frappe dans le vide', () => {
    expect(MOTS[VERDICT.PARFAIT]).toBe('Parfait');
    expect(MOTS[VERDICT.MANQUEE]).toBe('Raté');
    expect(MOTS[VERDICT.LACHEE]).toBe('Lâché');
    expect(MOTS[VERDICT.DANS_LE_VIDE]).toBe('');
  });
});

describe('la salve', () => {
  it('part une fois à cinquante, puis à cent', () => {
    expect(SALVE).toBe(50);
    expect(franchitSalve(49, 50)).toBe(true);
    expect(franchitSalve(50, 51)).toBe(false);
    expect(franchitSalve(99, 100)).toBe(true);
  });

  it('ne part pas quand la série casse', () => {
    expect(franchitSalve(60, 0)).toBe(false);
  });
});

describe('sans une fausse note', () => {
  const jouer = (...v: (typeof VERDICT)[keyof typeof VERDICT][]) => v.reduce(compter, COMPTE_NEUF);

  it('compte une corde tenue jusqu’au bout comme juste', () => {
    const c = jouer(VERDICT.PARFAIT, VERDICT.PARFAIT, VERDICT.TENUE);
    expect(sansUneFausseNote(c)).toBe(true);
    // Le moteur le dit aussi, désormais : les deux ne doivent jamais diverger.
    expect(toutParfait(c)).toBe(true);
  });

  it('refuse un « bien », une corde lâchée, une note manquée', () => {
    expect(sansUneFausseNote(jouer(VERDICT.PARFAIT, VERDICT.BIEN))).toBe(false);
    expect(sansUneFausseNote(jouer(VERDICT.PARFAIT, VERDICT.LACHEE))).toBe(false);
    expect(sansUneFausseNote(jouer(VERDICT.PARFAIT, VERDICT.MANQUEE))).toBe(false);
  });

  it('ignore les frappes dans le vide, qui ne sont pas des notes', () => {
    expect(sansUneFausseNote(jouer(VERDICT.PARFAIT, VERDICT.DANS_LE_VIDE))).toBe(true);
  });
});

describe('sensDe — tôt ou tard, quand l’écart est net', () => {
  it('ne dit rien d’une frappe parfaite ou presque', () => {
    expect(sensDe(VERDICT.PARFAIT, 0.03)).toBe(null);
    expect(sensDe(VERDICT.BIEN, 0.02)).toBe(null);
    expect(sensDe(VERDICT.BIEN, -0.02)).toBe(null);
  });
  it('dit « tôt » quand la note était encore à venir, « tard » quand elle était passée', () => {
    expect(sensDe(VERDICT.BIEN, 0.05)).toBe('tôt');
    expect(sensDe(VERDICT.PASSABLE, -0.1)).toBe('tard');
  });
  it('se tait sur les tenues, les ratés et les frappes dans le vide', () => {
    expect(sensDe(VERDICT.TENUE, 0.1)).toBe(null);
    expect(sensDe(VERDICT.MANQUEE, 0.1)).toBe(null);
    expect(sensDe(VERDICT.LACHEE, 0.1)).toBe(null);
  });
});

describe('couchantDe — la lumière baisse au fil du morceau', () => {
  it('rien au début, le plein à la fin, sans jamais dépasser', () => {
    expect(couchantDe(0, 100)).toBe(0);
    expect(couchantDe(-2, 100)).toBe(0);
    expect(couchantDe(100, 100)).toBeCloseTo(1, 5);
    expect(couchantDe(140, 100)).toBe(1);
  });
  it('baisse lentement d’abord, puis plus vite vers la fin (comme le soleil)', () => {
    expect(couchantDe(50, 100)).toBeLessThan(0.5);
    expect(couchantDe(90, 100) - couchantDe(80, 100)).toBeGreaterThan(couchantDe(20, 100) - couchantDe(10, 100));
  });
  it('un morceau sans durée ne change rien', () => {
    expect(couchantDe(10, 0)).toBe(0);
  });
});
