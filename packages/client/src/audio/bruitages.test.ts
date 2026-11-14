/**
 * On ne teste pas le son lui-même — jsdom n'a pas de carte son — mais que
 * chaque fonction ne lève rien en l'absence d'AudioContext (navigateur sans
 * Web Audio, ou test) : c'est la même garde que `Jeu.tsx` pose déjà pour le
 * jeu lui-même.
 */
import { describe, expect, it } from 'vitest';

import { carillon, clicMenu, misSousTension, prechargerSon, serieCassee } from './bruitages.js';

describe('les bruitages d’interface', () => {
  it('ne lèvent rien sans AudioContext disponible', () => {
    expect(() => clicMenu()).not.toThrow();
    expect(() => misSousTension()).not.toThrow();
    expect(() => serieCassee()).not.toThrow();
    expect(() => carillon()).not.toThrow();
  });

  it('ne lève rien quand le son enregistré est introuvable', async () => {
    await expect(prechargerSon('volee')).resolves.toBeUndefined();
    expect(() => carillon()).not.toThrow();
  });
});
