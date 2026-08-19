/**
 * La gamme : d'un nom de note à une hauteur, et d'une hauteur à une fréquence.
 *
 * Deux représentations, et une seule fait autorité. Le **numéro MIDI** est un
 * entier — `c4` vaut 60, le demi-ton vaut 1 — et c'est lui que la partition, le
 * jugement et les tests manipulent. La fréquence n'apparaît qu'au dernier
 * moment, quand il faut donner un nombre à un oscillateur.
 *
 * L'ordre importe : transposer un morceau, filtrer une mélodie ou comparer deux
 * notes sont des opérations exactes sur des entiers, et deviendraient des
 * comparaisons de flottants si l'on gardait des hertz partout.
 */

/** `a4` — le la du diapason. C'est la seule fréquence écrite du dépôt. */
export const LA_DIAPASON_HZ = 440;

/** Le numéro MIDI de `a4`. Tout le reste s'en déduit. */
export const LA_DIAPASON_MIDI = 69;

/** Les douze degrés, en demi-tons depuis `c`. */
const DEGRES: Readonly<Record<string, number>> = {
  c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11,
};

/** Ce qu'un nom de note mal formé déclenche. Nommée : on ne compose pas à l'aveugle. */
export class NoteIllisible extends Error {
  constructor(public readonly texte: string) {
    super(`note illisible : « ${texte} »`);
    this.name = 'NoteIllisible';
  }
}

/**
 * `c4`, `f#3`, `bb5` — un degré, une altération optionnelle, une octave.
 *
 * L'octave suit la convention scientifique où `c4` est le do central, donc
 * `a4` est bien le diapason. C'est celle des claviers et des trackers ; celle
 * de Yamaha, qui décale d'une octave, ne vaut pas mieux mais différerait des
 * chiffres que tout le monde connaît.
 */
export function midiDe(nom: string): number {
  const m = /^([a-g])(#|b)?(-?\d)$/.exec(nom.trim().toLowerCase());
  if (m === null) throw new NoteIllisible(nom);
  const [, lettre, alteration, octave] = m;
  const degre = DEGRES[lettre as string];
  if (degre === undefined) throw new NoteIllisible(nom);
  const decalage = alteration === '#' ? 1 : alteration === 'b' ? -1 : 0;
  // `c4` = 60 : l'octave 4 commence à 60, et l'octave -1 à 0.
  return (Number(octave) + 1) * 12 + degre + decalage;
}

/**
 * La fréquence d'un numéro MIDI, en hertz.
 *
 * Le tempérament est égal — douze demi-tons par octave, chacun dans le rapport
 * `2^(1/12)`. Un tempérament juste sonnerait mieux sur un accord et faux dès
 * qu'on change de tonalité ; aucun des trois morceaux n'a de raison d'y aller.
 */
export const frequenceDe = (midi: number): number =>
  LA_DIAPASON_HZ * 2 ** ((midi - LA_DIAPASON_MIDI) / 12);

/** Le nom d'un numéro MIDI, en dièses. Pour les messages d'erreur et l'inspection. */
export function nomDe(midi: number): string {
  const NOMS = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
  const octave = Math.floor(midi / 12) - 1;
  return `${NOMS[((midi % 12) + 12) % 12]}${octave}`;
}
