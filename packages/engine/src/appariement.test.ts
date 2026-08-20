import { describe, expect, it } from 'vitest';

import {
  apparier, ECART_DUREE_MAX, empreinteDe, normaliserNom, type EntreeAppariement,
} from './appariement.js';

describe('normaliserNom', () => {
  it('retire l’extension, quelle qu’elle soit', () => {
    expect(normaliserNom('Klaxon.mp3')).toBe('klaxon');
    expect(normaliserNom('Klaxon.ogg')).toBe('klaxon');
    expect(normaliserNom('Klaxon.flac')).toBe('klaxon');
  });

  it('ne retire que la dernière extension, et seulement si on la connaît', () => {
    expect(normaliserNom('mix.final.mp3')).toBe('mix.final');
    // `.zip` n'est pas un format audio : le nom reste entier plutôt que de
    // perdre silencieusement un morceau de titre.
    expect(normaliserNom('archive.zip')).toBe('archive.zip');
  });

  it('ignore le chemin qui précède', () => {
    expect(normaliserNom('/musique/24. PRiSM/Klaxon.mp3')).toBe('klaxon');
  });

  it('replie les espaces et la casse, sans toucher au reste', () => {
    expect(normaliserNom('  Blippy   Trance .mp3')).toBe('blippy trance');
    // Les crochets portent du sens dans ces titres : ils restent.
    expect(normaliserNom('[X] 人マニア.mp3')).toBe('[x] 人マニア');
  });

  /*
   * Le piège qui motive tout le module : macOS écrit ses noms de fichiers en
   * NFD, le reste du monde en NFC. Sans normalisation, le même morceau donne
   * deux empreintes selon la machine qui l'a nommé, et l'appariement échoue
   * silencieusement.
   */
  it('rapproche NFD et NFC, qui s’affichent pareil', () => {
    const nfc = 'がぎぐ.mp3';
    const nfd = 'がぎぐ.mp3'.normalize('NFD');
    expect(nfd).not.toBe(nfc);
    expect(normaliserNom(nfd)).toBe(normaliserNom(nfc));
    expect(empreinteDe(nfd)).toBe(empreinteDe(nfc));
  });
});

describe('empreinteDe', () => {
  it('rend seize chiffres hexadécimaux', () => {
    expect(empreinteDe('Klaxon.mp3')).toMatch(/^[0-9a-f]{16}$/);
  });

  it('est stable d’un appel à l’autre', () => {
    expect(empreinteDe('[嘘] ライアーダンサー.ogg'))
      .toBe(empreinteDe('[嘘] ライアーダンサー.ogg'));
  });

  it('sépare deux titres proches', () => {
    expect(empreinteDe('Klaxon.mp3')).not.toBe(empreinteDe('Klaxons.mp3'));
  });

  it('ne distingue aucun des morceaux du répertoire personnel', () => {
    // Un échantillon des noms réellement présents : s'ils entraient en
    // collision, l'appariement rendrait la carte d'un autre morceau.
    const noms = [
      'ピポピポ -People People- feat. ななひら.mp3',
      'はげしこの夜 -Psylent Crazy Night-.mp3',
      '天狗の落とし文 feat. ｙｔｒ [DX].mp3',
      '有明-Ariake.mp3',
      '転生林檎.mp3',
      '勇者.mp3',
      '[X] 人マニア.ogg',
      '[一] もうみんなしねばいいのに.ogg',
      '[右]The wheel to the right.mp3',
      '[嘘] ライアーダンサー.ogg',
      '[音] On your mark (104期 Ver.).mp3',
    ];
    expect(new Set(noms.map(empreinteDe)).size).toBe(noms.length);
  });
});

describe('apparier', () => {
  const entree = (nom: string, d: number): EntreeAppariement => ({ e: empreinteDe(nom), d });
  const index = [entree('Klaxon.mp3', 155.86), entree('Veilleuse.mp3', 50.2)];

  it('retrouve le morceau quand le nom et la durée concordent', () => {
    expect(apparier(index, 'Klaxon.mp3', 155.86)?.d).toBe(155.86);
  });

  it('tolère l’écart d’un ré-encodage', () => {
    expect(apparier(index, 'Klaxon.mp3', 155.86 + ECART_DUREE_MAX / 2)).toBeDefined();
  });

  /*
   * Le cas qui compte : une version longue porte le même nom et dure autre
   * chose. Lui donner la carte de la version courte produirait un morceau juste
   * pendant dix secondes puis faux jusqu'au bout — pire qu'une analyse.
   */
  it('refuse un montage différent, même sous le même nom', () => {
    expect(apparier(index, 'Klaxon.mp3', 155.86 + 30)).toBeUndefined();
  });

  it('refuse un nom inconnu', () => {
    expect(apparier(index, 'Autre chose.mp3', 155.86)).toBeUndefined();
  });

  it('garde la durée la plus proche quand plusieurs entrées se présentent', () => {
    const doublon = [entree('Klaxon.mp3', 155.6), entree('Klaxon.mp3', 155.86)];
    expect(apparier(doublon, 'Klaxon.mp3', 155.87)?.d).toBe(155.86);
  });

  it('rend undefined sur un index vide', () => {
    expect(apparier([], 'Klaxon.mp3', 155.86)).toBeUndefined();
  });
});
