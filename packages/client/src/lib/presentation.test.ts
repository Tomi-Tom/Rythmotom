import { describe, expect, it } from 'vitest';

import { VERDICT } from '@rythmotom/engine';

import { libelleDe } from './presentation.js';

describe('libelleDe', () => {
  it('donne un libellé pour chaque verdict jugé', () => {
    expect(libelleDe(VERDICT.PARFAIT)).toBe('PARFAIT');
    expect(libelleDe(VERDICT.MANQUEE)).toBe('RATÉ');
    expect(libelleDe(VERDICT.TENUE)).toBe('TENU');
    expect(libelleDe(VERDICT.LACHEE)).toBe('LÂCHÉ');
  });

  it('rend une chaîne vide pour une frappe dans le vide', () => {
    // `DANS_LE_VIDE` ne casse pas la série et n'a pas droit à une annonce :
    // afficher quelque chose donnerait au doigt qui ripe la même importance
    // qu'une vraie frappe.
    expect(libelleDe(VERDICT.DANS_LE_VIDE)).toBe('');
  });
});
