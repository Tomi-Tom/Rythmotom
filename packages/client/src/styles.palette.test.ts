/**
 * Les couleurs du clocher, lues directement dans le CSS source : ni jsdom ni
 * un navigateur ne calcule une variable depuis un fichier non chargé, donc ce
 * test lit le texte plutôt que le DOM.
 */
// @vitest-environment node

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

const variable = (nom: string): string | undefined =>
  new RegExp(`--${nom}:\\s*(#[0-9a-fA-F]{6})`).exec(CSS)?.[1]?.toLowerCase();

describe('la palette du clocher', () => {
  it('pose la pierre et le chêne noirci', () => {
    expect(variable('pierre')).toBe('#5e4f3d');
    expect(variable('chene-noir')).toBe('#241a12');
  });
  it('pose le bronze et son reflet, distincts', () => {
    expect(variable('bronze')).toBe('#b98a44');
    expect(variable('bronze-clair')).toBe('#f0cf86');
  });
  it('pose le vert-de-gris des ratés, loin du bronze', () => {
    expect(variable('vdg')).toBe('#6fa190');
    expect(variable('vdg')).not.toBe(variable('bronze'));
  });
  it('garde les couleurs de l’éditeur, qui n’est pas encore habillé', () => {
    expect(variable('chassis')).toBe('#04060f');
    expect(variable('phosphore')).toBe('#7cf9d0');
  });
});
