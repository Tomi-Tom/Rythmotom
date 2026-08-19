import { describe, expect, it } from 'vitest';

import { NoteIllisible } from './gamme.js';
import { PartitionIllisible, lireBatterie, lireNotes } from './notation.js';
import { PERCUSSION } from './partition.js';

const CADRE = { pasParMesure: 4, nom: 'essai' };

describe('la lecture d’une ligne de notes', () => {
  it('place une note par pas, dans l’ordre de lecture', () => {
    expect(lireNotes('c4 d4 e4 f4', CADRE)).toEqual([
      { pas: 0, duree: 1, midi: 60 },
      { pas: 1, duree: 1, midi: 62 },
      { pas: 2, duree: 1, midi: 64 },
      { pas: 3, duree: 1, midi: 65 },
    ]);
  });

  it('saute les silences sans décaler ce qui suit', () => {
    expect(lireNotes('c4 . . g4', CADRE)).toEqual([
      { pas: 0, duree: 1, midi: 60 },
      { pas: 3, duree: 1, midi: 67 },
    ]);
  });

  it('allonge la note d’un pas par tenue', () => {
    expect(lireNotes('c4 - - .', CADRE)).toEqual([{ pas: 0, duree: 3, midi: 60 }]);
  });

  it('enchaîne les mesures sans rien décaler', () => {
    const notes = lireNotes('c4 . . . | . . . g4', CADRE);
    expect(notes.map((n) => n.pas)).toEqual([0, 7]);
  });

  it('tient une note par-dessus la barre de mesure', () => {
    // Une tenue qui traverse la barre est de la musique ordinaire ; la barre ne
    // compte que les pas, elle n'interrompt rien.
    expect(lireNotes('c4 - - - | - - - .', CADRE)).toEqual([{ pas: 0, duree: 7, midi: 60 }]);
  });

  it('accepte les espaces d’alignement, qui servent à composer', () => {
    expect(lireNotes('  c4   -    .  .  ', CADRE)).toEqual([{ pas: 0, duree: 2, midi: 60 }]);
  });
});

describe('les garde-fous', () => {
  it('dit quelle mesure est fausse, et de combien', () => {
    // C'est tout l'intérêt de la barre : sans ce contrôle, la croche manquante
    // de la mesure 2 décale les trente mesures suivantes et l'on cherche
    // l'erreur à l'oreille.
    expect(() => lireNotes('c4 d4 e4 f4 | g4 a4 b4', CADRE))
      .toThrow(/mesure 2 : 3 pas au lieu de 4/);
  });

  it('refuse une ligne qui ne fait pas un compte rond de mesures', () => {
    expect(() => lireNotes('c4 d4 e4', CADRE)).toThrow(PartitionIllisible);
  });

  it('refuse une tenue qui n’a rien à prolonger', () => {
    expect(() => lireNotes('- c4 . .', CADRE)).toThrow(/sans note à prolonger/);
  });

  it('coupe la tenue après un silence, plutôt que de sauter par-dessus', () => {
    // `c4 . -` ne veut rien dire : la note s'est arrêtée au silence.
    expect(() => lireNotes('c4 . - .', CADRE)).toThrow(/sans note à prolonger/);
  });

  it('refuse un symbole de batterie dans une ligne de notes', () => {
    expect(() => lireNotes('c4 k e4 f4', CADRE)).toThrow(NoteIllisible);
  });
});

describe('la lecture d’une ligne de batterie', () => {
  it('lit les quatre pièces', () => {
    expect(lireBatterie('k s h o', CADRE)).toEqual([
      { pas: 0, percussion: PERCUSSION.GROSSE },
      { pas: 1, percussion: PERCUSSION.CLAIRE },
      { pas: 2, percussion: PERCUSSION.CHARLEY },
      { pas: 3, percussion: PERCUSSION.OUVERT },
    ]);
  });

  it('frappe plusieurs pièces au même pas', () => {
    // Une batterie joue par définition plusieurs pièces ensemble ; une ligne
    // par pièce rendrait le rythme illisible à la composition.
    expect(lireBatterie('kh . s .', CADRE)).toEqual([
      { pas: 0, percussion: PERCUSSION.GROSSE },
      { pas: 0, percussion: PERCUSSION.CHARLEY },
      { pas: 2, percussion: PERCUSSION.CLAIRE },
    ]);
  });

  it('refuse une pièce inconnue en la nommant', () => {
    expect(() => lireBatterie('k x s .', CADRE)).toThrow(/« x » n'est pas une pièce/);
  });
});
