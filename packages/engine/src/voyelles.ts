/**
 * Les voyelles chantées, et où placer leurs formants.
 *
 * ─── CE QU'EST UNE VOYELLE, POUR UN SYNTHÉTISEUR ────────────────────────────
 *
 * La gorge produit un son riche en harmoniques ; la bouche, en changeant de
 * forme, renforce certaines bandes de fréquences et en étouffe d'autres. Ces
 * bosses de résonance s'appellent des **formants**, et il en suffit de trois
 * pour qu'une oreille humaine reconnaisse une voyelle — les deux premières
 * font l'essentiel du travail.
 *
 * Autrement dit : une voyelle n'est pas une hauteur, c'est un **filtre**. C'est
 * pour cela qu'on reconnaît un « a » qu'il soit chanté grave ou aigu, et c'est
 * pour cela que ce fichier ne contient aucune note.
 *
 * Les valeurs ci-dessous sont celles d'une voix aiguë. Elles ne sont pas
 * inventées : ce sont les formants mesurés sur des voyelles françaises, arrondis
 * à la dizaine, et remontés d'environ quinze pour cent — un conduit vocal court
 * place ses résonances plus haut, et c'est ce qui fait entendre une voix
 * d'enfant ou de soprano plutôt qu'un baryton.
 */

export const VOYELLE = {
  A: 'a',
  E: 'e',
  I: 'i',
  O: 'o',
  OU: 'ou',
} as const;

export type Voyelle = (typeof VOYELLE)[keyof typeof VOYELLE];

/** Les trois formants d'une voyelle, en hertz. */
export interface Formants {
  readonly f1: number;
  readonly f2: number;
  readonly f3: number;
}

export const FORMANTS: Readonly<Record<Voyelle, Formants>> = {
  // Bouche ouverte : le premier formant monte, le second reste bas.
  [VOYELLE.A]: { f1: 900, f2: 1500, f3: 2900 },
  // Bouche étirée : les deux premiers s'écartent au maximum.
  [VOYELLE.E]: { f1: 500, f2: 2100, f3: 2900 },
  [VOYELLE.I]: { f1: 340, f2: 2600, f3: 3300 },
  // Bouche arrondie : les deux premiers se rapprochent, tout descend.
  [VOYELLE.O]: { f1: 450, f2: 900, f3: 2600 },
  [VOYELLE.OU]: { f1: 330, f2: 800, f3: 2300 },
};

/** Les voyelles dans l'ordre où on les prononce, pour lire une suite. */
const PAR_LETTRE: Readonly<Record<string, Voyelle>> = {
  a: VOYELLE.A, e: VOYELLE.E, i: VOYELLE.I, o: VOYELLE.O, u: VOYELLE.OU,
};

/**
 * Lit une suite de voyelles écrite à la main — « a i o u e » — et la rend en
 * boucle, une par note.
 *
 * C'est volontairement rudimentaire : il ne s'agit pas de faire prononcer un
 * texte, mais de donner à la ligne chantée assez de variété pour qu'elle ne
 * sonne pas comme une sirène. Une vraie prononciation demanderait des consonnes,
 * donc des transitions, donc un tout autre projet.
 */
export function lireVoyelles(source: string): Voyelle[] {
  const suite: Voyelle[] = [];
  for (const lettre of source.toLowerCase()) {
    const v = PAR_LETTRE[lettre];
    if (v !== undefined) suite.push(v);
  }
  return suite.length > 0 ? suite : [VOYELLE.A];
}

/** La voyelle de la n-ième note, la suite se répétant. */
export const voyelleDe = (suite: readonly Voyelle[], n: number): Voyelle =>
  suite[((n % suite.length) + suite.length) % suite.length] as Voyelle;
