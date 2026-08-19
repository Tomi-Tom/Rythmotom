/**
 * Un morceau **enregistré**, par opposition aux morceaux synthétisés.
 *
 * ─── DEUX SORTES DE MORCEAUX, ET C'EST ASSUMÉ ───────────────────────────────
 *
 * Les morceaux de la maison sont écrits note à note : le joueur *tient la
 * mélodie*, et une note ratée ne sonne pas. C'est ce que la synthèse permet et
 * qu'aucune piste enregistrée ne permettra jamais — on ne peut pas retirer une
 * ligne d'un mixage.
 *
 * Alors la règle change, mais l'esprit tient : sur un enregistrement, **rater
 * assourdit la musique**. Un filtre se ferme, le son recule d'un pas, et l'on
 * entend qu'on a manqué avant même d'avoir lu quoi que ce soit. Ce n'est pas le
 * même effet ; c'est la même idée, portée par le seul moyen disponible.
 *
 * ─── LA CARTE EST FABRIQUÉE HORS LIGNE ──────────────────────────────────────
 *
 * L'analyse d'un morceau — flux spectral, calage de grille, quantification —
 * est faite une fois par `scripts/analyser.mjs`, et son résultat est rangé dans
 * le dépôt. Le joueur n'attend donc rien, et surtout : la carte est un
 * **fichier qu'on peut lire, tester et corriger à la main**, au lieu d'un
 * calcul qui se referait différemment à chaque visite.
 */

import type { NoteCarte } from './grille.js';
import { DIFFICULTE, type Difficulte, type NoteDeVoie } from './voies.js';

/** La licence d'un enregistrement. Elle s'affiche : c'est la contrepartie. */
export interface Licence {
  readonly nom: string;
  readonly url: string;
  readonly auteur: string;
  readonly source: string;
}

export interface Piste {
  readonly id: string;
  readonly titre: string;
  readonly sousTitre: string;
  /** Chemin du fichier audio, servi tel quel. */
  readonly fichier: string;
  readonly tempoBpm: number;
  readonly subdivision: number;
  readonly offset: number;
  /** Durée du fichier, en secondes. */
  readonly duree: number;
  readonly couleur: string;
  readonly licence: Licence;
  readonly notes: readonly NoteCarte[];
}

/**
 * Quelle part de la carte revient au joueur.
 *
 * Ici la difficulté ne peut pas être un partage avec la machine — il n'y a rien
 * à partager, la musique est entière dans le fichier. C'est donc une **densité**,
 * et on la choisit par la force de l'attaque plutôt qu'au hasard : en facile on
 * garde les temps et les coups les plus francs, c'est-à-dire ce que n'importe
 * qui frapperait spontanément en écoutant.
 */
/**
 * Combien de notes par seconde, au plus, à chaque difficulté.
 *
 * C'est le réglage qui décide si le morceau est jouable, et il ne peut pas
 * venir du signal : un morceau électronique offre cinq attaques par seconde
 * parce qu'il a un charleston en doubles-croches, mais **personne ne joue à
 * cinq frappes par seconde** — ce n'est plus du rythme, c'est de la vitesse de
 * doigt. On plafonne donc, et l'on garde les attaques les plus franches.
 */
export const DENSITE_MAX: Readonly<Record<Difficulte, number>> = {
  [DIFFICULTE.FACILE]: 1.4,
  [DIFFICULTE.NORMAL]: 2.4,
  [DIFFICULTE.DIFFICILE]: 3.6,
};

/**
 * Ne garde qu'un nombre borné de notes par seconde, les plus fortes d'abord.
 *
 * La sélection est gloutonne sur une fenêtre glissante d'une seconde : on
 * parcourt les notes par force décroissante et l'on refuse celles qui feraient
 * déborder leur voisinage. Choisir « une sur deux » donnerait le même compte
 * en supprimant des temps forts, ce qui s'entend immédiatement.
 */
function plafonner(notes: readonly NoteCarte[], parSeconde: number): NoteCarte[] {
  const gardees: NoteCarte[] = [];
  const tri = [...notes].sort((a, b) => b.force - a.force);

  for (const n of tri) {
    const voisines = gardees.filter((g) => Math.abs(g.instant - n.instant) <= 0.5).length;
    if (voisines < parSeconde) gardees.push(n);
  }
  return gardees.sort((a, b) => a.instant - b.instant);
}

export function repartirPiste(piste: Piste, difficulte: Difficulte): NoteDeVoie[] {
  const surTemps = (n: NoteCarte) => n.pas % piste.subdivision === 0;
  const surDemiTemps = (n: NoteCarte) => n.pas % (piste.subdivision / 2) === 0;

  // Le seuil de force se lit sur la distribution du morceau : un seuil absolu
  // garderait tout d'un morceau fort et rien d'un morceau doux.
  const forces = piste.notes.map((n) => n.force).sort((a, b) => a - b);
  const quantile = (q: number): number =>
    forces.length === 0 ? 0 : (forces[Math.min(forces.length - 1, Math.floor(q * forces.length))] as number);

  const garde = (n: NoteCarte): boolean => {
    switch (difficulte) {
      case DIFFICULTE.FACILE:
        return surTemps(n) && n.force >= quantile(0.25);
      case DIFFICULTE.NORMAL:
        return surDemiTemps(n) || n.force >= quantile(0.7);
      case DIFFICULTE.DIFFICILE:
        return true;
    }
  };

  const retenues = plafonner(piste.notes.filter(garde), DENSITE_MAX[difficulte]);

  return retenues.map((n) => ({
    // Pas de note de synthé derrière : sur un enregistrement, c'est le fichier
    // qui joue. Le champ reste pour que le rendu et le jugement traitent les
    // deux sortes de morceaux sans savoir laquelle ils ont sous la main.
    note: { pas: n.pas, duree: n.tenue ? Math.max(1, Math.round((n.fin - n.instant) * 8)) : 1, midi: 0 },
    voie: n.voie,
    instant: n.instant,
    fin: n.fin,
    tenue: n.tenue,
  }));
}
