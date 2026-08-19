import { describe, expect, it } from 'vitest';

import { LA_DIAPASON_HZ, NoteIllisible, frequenceDe, midiDe, nomDe } from './gamme.js';

describe('le nom d’une note vers son numéro MIDI', () => {
  it('place le do central à 60 et le diapason à 69', () => {
    expect(midiDe('c4')).toBe(60);
    expect(midiDe('a4')).toBe(69);
  });

  it('lit les sept degrés dans l’ordre de la gamme', () => {
    expect(['c4', 'd4', 'e4', 'f4', 'g4', 'a4', 'b4'].map(midiDe))
      .toEqual([60, 62, 64, 65, 67, 69, 71]);
  });

  it('monte d’un demi-ton au dièse et descend d’un au bémol', () => {
    expect(midiDe('f#4')).toBe(66);
    expect(midiDe('gb4')).toBe(66); // la même touche, écrite de l'autre côté
    expect(midiDe('bb3')).toBe(58);
  });

  it('change d’octave tous les douze demi-tons', () => {
    expect(midiDe('c5') - midiDe('c4')).toBe(12);
    expect(midiDe('c1')).toBe(24);
    expect(midiDe('c-1')).toBe(0);
  });

  it('ignore la casse et les espaces', () => {
    expect(midiDe(' C4 ')).toBe(60);
    expect(midiDe('F#3')).toBe(54);
  });

  it('refuse ce qui n’est pas une note, plutôt que de rendre un nombre faux', () => {
    // Un `NaN` silencieux se propagerait jusqu'à l'oscillateur et sortirait un
    // morceau muet sans qu'une seule ligne dise pourquoi.
    for (const faux of ['h4', 'c', '4c', 'c##4', '', 'do4']) {
      expect(() => midiDe(faux), faux).toThrow(NoteIllisible);
    }
  });
});

describe('le numéro MIDI vers sa fréquence', () => {
  it('rend exactement le diapason pour a4', () => {
    expect(frequenceDe(69)).toBe(LA_DIAPASON_HZ);
  });

  it('double la fréquence à chaque octave', () => {
    expect(frequenceDe(81)).toBeCloseTo(880, 9);
    expect(frequenceDe(57)).toBeCloseTo(220, 9);
  });

  it('donne au do central sa valeur connue', () => {
    expect(frequenceDe(60)).toBeCloseTo(261.6255653, 6);
  });
});

describe('le retour au nom', () => {
  it('rend le nom de départ pour toute note écrite en dièses', () => {
    for (const nom of ['c4', 'c#4', 'a0', 'g#7', 'b3']) {
      expect(nomDe(midiDe(nom))).toBe(nom);
    }
  });
});
