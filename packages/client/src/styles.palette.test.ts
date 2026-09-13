/**
 * Les cinq couleurs de l'identité « borne d'écoute de minuit » (rapport,
 * section D), lues directement dans le CSS source : ni jsdom ni un
 * navigateur ne calcule une variable custom property depuis un fichier non
 * chargé, donc ce test lit le texte plutôt que le DOM.
 */
/*
 * Ce fichier tourne dans Node, pas dans jsdom.
 *
 * Deux raisons, et la seconde décide : il n'y a pas de DOM à monter pour lire
 * un fichier, et sous jsdom `import.meta.url` est une URL `http:` — le
 * `new URL('./styles.css', …)` du plan y échoue sur « The URL must be of
 * scheme file ». Le `?raw` de Vite ne fait pas mieux : son greffon CSS
 * l'intercepte et rend une chaîne vide.
 */
// @vitest-environment node

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

const variable = (nom: string): string | undefined =>
  new RegExp(`--${nom}:\\s*(#[0-9a-fA-F]{6})`).exec(CSS)?.[1];

describe('la palette', () => {
  it('pose l’encre du meuble à #04060F', () => {
    expect(variable('chassis')?.toLowerCase()).toBe('#04060f');
  });
  it('pose le phosphore à #7CF9D0, distinct du néon cyan', () => {
    expect(variable('phosphore')?.toLowerCase()).toBe('#7cf9d0');
    expect(variable('neon-2')?.toLowerCase()).toBe('#5ad9ff');
    expect(variable('phosphore')).not.toBe(variable('neon-2'));
  });
  it('pose le magenta d’alerte à #FF3D78', () => {
    expect(variable('neon')?.toLowerCase()).toBe('#ff3d78');
  });
  it('pose l’ambre de brûlure à #F5B942', () => {
    expect(variable('ambre')?.toLowerCase()).toBe('#f5b942');
  });
});
