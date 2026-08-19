/**
 * Les figures : ce que la main reconnaît et peut anticiper.
 *
 * ─── LE DÉFAUT QUE CE FICHIER CORRIGE ───────────────────────────────────────
 *
 * La carte choisissait ses notes par **force**, leur donnait une voie d'après la
 * **brillance** du son, puis écartait mécaniquement celles qui se marchaient
 * dessus. Chacune de ces trois décisions est défendable prise seule, et leur
 * somme donnait un semis : à sept notes par seconde, les colonnes se succédaient
 * sans qu'aucune figure ne se dessine, et l'on ne pouvait que réagir note à
 * note. C'est épuisant et c'est injouable — non parce qu'il y a trop de notes,
 * mais parce qu'il n'y a **rien à reconnaître**.
 *
 * Un jeu de rythme ne se lit pas note à note. La main apprend des **figures** —
 * l'escalier, l'alternance, le zigzag, le trille — et les exécute d'un bloc. On
 * ne lit pas quatre notes, on lit « un escalier montant », et c'est ce qui
 * permet de jouer plus vite qu'on ne peut lire.
 *
 * ─── TROIS RÈGLES, ET ELLES COMPTENT AUTANT L'UNE QUE L'AUTRE ───────────────
 *
 * **Une rafale reçoit une figure entière**, pas une voie par note. Le
 * groupement se fait sur l'écart : des notes séparées de moins d'un quart de
 * seconde appartiennent au même geste.
 *
 * **Le même motif rythmique reçoit toujours la même figure**, dans un morceau
 * donné. C'est ce qui fait qu'une carte s'apprend : le refrain revient, et la
 * main sait déjà quoi faire. On hache la suite des écarts en pas — donc la
 * figure rythmique elle-même, indépendamment de l'endroit — et ce hachage
 * choisit la figure. Rien n'est mémorisé, tout est recalculé : deux passages
 * identiques tombent sur la même figure parce qu'ils ont la même clé.
 *
 * **Chaque morceau a son vocabulaire.** Trois figures tirées du nom du morceau,
 * pas les six : deux morceaux ne se jouent pas pareil, et l'un préfère les
 * escaliers là où l'autre roule sur des alternances. C'est ce qui donne à une
 * bande un caractère sous les doigts, et pas seulement dans les oreilles.
 */

import { NB_VOIES } from './voies.js';

/**
 * Une figure de voies.
 *
 * `voie` rend la colonne de la `i`-ème note d'une rafale, à partir d'une ancre
 * — la région du clavier où la rafale se tient, déduite de la brillance du son.
 *
 * **Invariant** : deux notes consécutives ne tombent jamais sur la même voie.
 * Un doigt ne refrappe pas en cinquante millisecondes, et toute figure qui le
 * demanderait serait injouable quelle que soit sa beauté sur le papier.
 */
export interface Figure {
  readonly nom: string;
  readonly voie: (i: number, ancre: number) => number;
  /**
   * Combien de colonnes distinctes la figure occupe.
   *
   * Une figure étroite laisse les autres voies vides tout le temps qu'elle dure.
   * Sur un morceau régulier, où toutes les mesures ont la même clé rythmique et
   * donc la même figure, cela donnait une carte qui n'utilisait **que deux
   * colonnes du début à la fin**. On les fait donc glisser — voir `ancreDe`.
   */
  readonly largeur: number;
}

const boucle = (v: number): number => ((v % NB_VOIES) + NB_VOIES) % NB_VOIES;

/**
 * Le vocabulaire complet.
 *
 * Six figures, et pas davantage : au-delà, elles cessent d'être distinguables
 * les unes des autres à la vitesse où on les lit, et la carte redevient un
 * semis — avec le désavantage supplémentaire d'avoir l'air d'obéir à une règle
 * qu'on n'arrive pas à voir.
 */
export const FIGURES: readonly Figure[] = [
  {
    // La figure la plus lisible du genre : la main balaie dans un sens.
    nom: 'escalier montant',
    voie: (i, ancre) => boucle(ancre + i),
    largeur: NB_VOIES,
  },
  {
    nom: 'escalier descendant',
    voie: (i, ancre) => boucle(ancre - i),
    largeur: NB_VOIES,
  },
  {
    // Monte puis redescend sans boucler : le va-et-vient se sent dans le
    // poignet, là où l'escalier se sent dans les doigts.
    nom: 'zigzag',
    voie: (i, ancre) => {
      const periode = 2 * (NB_VOIES - 1);
      const k = i % periode;
      const montee = k < NB_VOIES ? k : periode - k;
      return ancre < NB_VOIES / 2 ? montee : NB_VOIES - 1 - montee;
    },
    largeur: NB_VOIES,
  },
  {
    // Deux voies écartées : les deux mains se répondent. C'est la figure des
    // passages tenus, où l'on veut de la régularité et non du déplacement.
    nom: 'alternance large',
    voie: (i, ancre) => (i % 2 === 0 ? boucle(ancre) : boucle(ancre + 2)),
    largeur: 2,
  },
  {
    // Deux voies voisines : deux doigts d'une même main, très rapide.
    nom: 'trille',
    voie: (i, ancre) => (i % 2 === 0 ? boucle(ancre) : boucle(ancre + 1)),
    largeur: 2,
  },
  {
    // Extérieur, intérieur, extérieur : la figure qui oblige à sauter, et qui
    // rend un drop physiquement plus lourd sans une note de plus.
    nom: 'vague',
    voie: (i, ancre) => {
      const ordre = [0, 2, 1, 3];
      return boucle(ancre + (ordre[i % ordre.length] as number));
    },
    largeur: NB_VOIES,
  },
];

/** Un hachage stable — FNV-1a, puis l'avalanche de Murmur. */
export function hacher(graine: number, ...valeurs: readonly number[]): number {
  let h = (0x811c9dc5 ^ graine) >>> 0;
  for (const v of valeurs) {
    h ^= v + 0x9e3779b9;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Une graine stable tirée du nom du morceau. */
export const graineDe = (id: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
};

/** Combien de figures distinctes un morceau emploie. */
export const FIGURES_PAR_MORCEAU = 3;

/**
 * Le vocabulaire d'un morceau : trois figures sur les six.
 *
 * Un escalier y est toujours — c'est la figure la plus lisible, et une carte
 * qui n'en contiendrait aucune n'offrirait aucune prise à la première écoute.
 */
export function grammaireDe(graine: number): Figure[] {
  const escalier = FIGURES[hacher(graine, 1) % 2] as Figure;
  const autres = FIGURES.filter((f) => f !== escalier);
  const choisies = [escalier];

  // Tirage sans remise, déterministe : on retire à mesure pour ne jamais
  // proposer deux fois la même figure au même morceau.
  const reste = [...autres];
  for (let k = 0; choisies.length < FIGURES_PAR_MORCEAU && reste.length > 0; k += 1) {
    const i = hacher(graine, 2, k) % reste.length;
    choisies.push(reste[i] as Figure);
    reste.splice(i, 1);
  }
  return choisies;
}

/** Une note telle que ce module la manipule : on ne touche qu'à la voie. */
export interface NoteAPlacer {
  readonly instant: number;
  readonly pas: number;
  readonly voie: number;
}

/**
 * En dessous de cet écart, deux notes appartiennent au même geste.
 *
 * Un quart de seconde : à 150 battements, c'est la croche. Les noires ne
 * groupent pas, les croches et tout ce qui est plus rapide si — ce qui
 * correspond à ce qu'on joue d'un seul mouvement.
 */
export const ECART_RAFALE = 0.26;

/** Le nombre minimal de notes pour qu'une figure ait un sens. */
export const RAFALE_MIN = 3;

/**
 * Au-delà, on repart sur une nouvelle figure.
 *
 * Le premier jet ne coupait que sur les silences. Sur un morceau régulier —
 * c'est-à-dire sur la plupart — il n'y en a aucun : le morceau entier formait
 * **une seule rafale de deux cent quarante notes**, et recevait donc une seule
 * figure. Un trille sur deux voies pendant une minute, ce qui est pire que le
 * semis qu'on voulait corriger.
 *
 * Une figure tient une phrase, pas un morceau.
 *
 * La coupe se fait d'abord sur la **demi-mesure**, et le maximum brut ne sert
 * que de garde-fou. Couper au douzième d'une mesure qui en compte seize donnait
 * une figure de douze notes suivie d'une de quatre : deux gestes bancals là où
 * la musique en propose deux de huit.
 */
export const NOTES_MAX_PAR_FIGURE = 12;

/** À partir de cette longueur, une demi-mesure suffit à couper. */
export const NOTES_AVANT_DEMI_MESURE = 6;

/**
 * Découpe la suite en rafales.
 *
 * Trois choses coupent : un **silence** plus long qu'un geste, une **frontière
 * de mesure**, et la longueur maximale. La mesure est la coupure la plus
 * importante des trois — c'est l'unité que la musique répète, donc celle sur
 * laquelle la main doit pouvoir se remettre en place.
 */
export function rafalesDe<T extends { instant: number; pas: number }>(
  notes: readonly T[], pasParMesure: number,
): T[][] {
  const groupes: T[][] = [];
  let courant: T[] = [];

  const couper = () => {
    if (courant.length > 0) groupes.push(courant);
    courant = [];
  };

  for (const n of notes) {
    const precedente = courant[courant.length - 1];
    if (precedente !== undefined) {
      const silence = n.instant - precedente.instant > ECART_RAFALE;
      const mesure = pasParMesure > 0
        && Math.floor(n.pas / pasParMesure) !== Math.floor(precedente.pas / pasParMesure);
      const demie = pasParMesure > 0
        && courant.length >= NOTES_AVANT_DEMI_MESURE
        && Math.floor(n.pas / (pasParMesure / 2)) !== Math.floor(precedente.pas / (pasParMesure / 2));
      if (silence || mesure || demie || courant.length >= NOTES_MAX_PAR_FIGURE) couper();
    }
    courant.push(n);
  }
  couper();
  return groupes;
}

/**
 * Pose les figures sur toute la carte.
 *
 * Les notes isolées, et les groupes trop courts pour porter une figure, gardent
 * la voie que leur brillance leur a donnée : c'est là que la piste continue de
 * **dessiner la musique**, et il serait absurde de sacrifier cela pour placer
 * une figure sur deux notes.
 */
export function poserFigures<T extends NoteAPlacer>(
  notes: readonly T[], graine: number, pasParMesure: number,
): T[] {
  const grammaire = grammaireDe(graine);
  const resultat: T[] = [];

  for (const [index, rafale] of rafalesDe(notes, pasParMesure).entries()) {
    if (rafale.length < RAFALE_MIN) {
      resultat.push(...rafale);
      continue;
    }

    /*
     * La clé rythmique : la suite des écarts en pas, et rien d'autre.
     *
     * Ni l'instant, ni la position dans le morceau, ni les voies d'origine. Deux
     * mesures qui sonnent pareil ont donc la même clé — c'est exactement ce
     * qu'on veut, puisque ce sont elles qui doivent recevoir la même figure.
     */
    const depart = (rafale[0] as T).pas;
    const dansLaMesure = pasParMesure > 0 ? depart % pasParMesure : 0;
    const ecarts = rafale.slice(1).map((n, i) => n.pas - (rafale[i] as T).pas);
    const cle = hacher(graine, rafale.length, dansLaMesure, ...ecarts);
    const figure = grammaire[cle % grammaire.length] as Figure;

    /*
     * L'ancre : la région où la rafale se tient.
     *
     * Elle vient des voies que la brillance avait données — la figure décide du
     * dessin, la musique décide encore de l'endroit — mais une figure **étroite**
     * la fait glisser d'une colonne à chaque rafale. Sans ce glissement, un
     * morceau régulier, dont toutes les mesures ont la même clé, recevait le
     * même trille sur les mêmes deux voies pendant une minute entière : la
     * moitié de la piste restait vide, et le peu qu'on jouait était une répétition
     * sans relief. Un trille qui se déplace de mesure en mesure est au contraire
     * une des figures les plus satisfaisantes du genre.
     */
    const moyenne = rafale.reduce((s, n) => s + n.voie, 0) / rafale.length;
    const glissement = figure.largeur < NB_VOIES ? index : 0;
    let ancre = boucle(Math.round(moyenne) + glissement);

    /*
     * La jonction entre deux figures.
     *
     * Chaque figure garantit qu'elle ne répète pas une colonne — mais rien ne
     * dit que sa première note diffère de la dernière de la figure précédente,
     * et à la frontière d'une mesure les deux se suivent d'une double-croche.
     * On décale alors l'ancre d'un cran : la figure est conservée, seule sa
     * position change, ce qui est exactement ce qu'une ancre est censée faire.
     */
    const derniere = resultat[resultat.length - 1];
    if (derniere !== undefined
      && (rafale[0] as T).instant - derniere.instant <= ECART_RAFALE
      && figure.voie(0, ancre) === derniere.voie) {
      ancre = boucle(ancre + 1);
    }

    for (const [i, n] of rafale.entries()) {
      resultat.push({ ...n, voie: figure.voie(i, ancre) });
    }
  }
  return resultat;
}
