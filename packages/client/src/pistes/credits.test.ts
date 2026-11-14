import { describe, expect, it } from 'vitest';

import { CREDITS, creditDe, mentionDe } from './credits.js';
import { ENREGISTREMENTS } from './index.js';

describe('les crédits, morceau par morceau', () => {
  it('chaque bande du catalogue a son crédit, et rien d’autre', () => {
    expect(Object.keys(CREDITS).sort()).toEqual(ENREGISTREMENTS.map((p) => p.id).sort());
  });

  it('chaque crédit dit le titre, l’auteur, la source, la licence et l’extrait', () => {
    for (const p of ENREGISTREMENTS) {
      const c = creditDe(p.id);
      expect(c, p.id).toBeDefined();
      if (c === undefined) continue;
      expect(c.titre.length).toBeGreaterThan(0);
      expect(c.auteur.length).toBeGreaterThan(0);
      expect(c.source).toMatch(/^https:\/\//);
      expect(c.licence.url).toMatch(/^https:\/\/creativecommons\.org\//);
      expect(c.modification).toMatch(/extrait de \d+ s/);
      // L'étiquette du menu et le crédit ne se contredisent pas.
      expect(c.licence.nom).toBe(p.licence.nom);
    }
  });

  it('un morceau CC BY dit qu’il a été modifié (CC BY 4.0, 3.a.1.B)', () => {
    const c = creditDe('space-jazz');
    expect(c?.licence.nom).toBe('CC BY 4.0');
    expect(mentionDe(c!)).toBe('« Space Jazz », Kevin MacLeod (incompetech.com) · CC BY 4.0 · extrait de 100 s, réencodé');
  });

  it('rien pour un morceau apporté', () => {
    expect(creditDe('fichier-du-joueur')).toBeUndefined();
  });
});
