/**
 * Le niveau d'une carte, sur une échelle de 1 à 15.
 *
 * ─── POURQUOI UN CHIFFRE, ET PAS TROIS MOTS ─────────────────────────────────
 *
 * « facile / normal / difficile » dit ce que le jeu fait de la carte, pas ce
 * que le morceau demande. Or *Zen Devils* en facile est plus dur que
 * *Blippy Trance* en normal, et rien ne le laissait deviner : le menu affichait
 * le même mot pour les deux, et le joueur découvrait l'écart en jouant.
 *
 * Tous les jeux du genre affichent un **chiffre par morceau et par
 * difficulté**, et c'est la première chose qu'on y regarde. C'est ce qui permet
 * de choisir sans avoir déjà joué, et de mesurer ses progrès autrement qu'en
 * atteignant la dernière ligne d'une liste.
 *
 * ─── CE QUI FAIT LA DIFFICULTÉ ──────────────────────────────────────────────
 *
 * Trois choses, et pas seulement la première :
 *
 * - la **densité moyenne**, évidemment ;
 * - la **pointe**, parce qu'un morceau se rate dans son passage le plus dense
 *   et nulle part ailleurs. Une carte régulière à cinq notes par seconde est
 *   franchement plus facile qu'une carte qui en fait trois puis neuf ;
 * - les **doubles notes**, qui ne coûtent pas un geste de plus mais demandent
 *   de placer deux doigts au lieu d'un, ce qui se paie au moment où ça arrive.
 *
 * Les tenues ne comptent pas : elles occupent un doigt mais laissent du temps,
 * et l'expérience du genre est qu'elles reposent plus qu'elles n'exigent.
 */

import type { NoteDeVoie } from './voies.js';

/** Les bornes de l'échelle. */
export const NIVEAU_MIN = 1;
export const NIVEAU_MAX = 15;

/** Sur quelle fenêtre on mesure la pointe, en secondes. */
const FENETRE_POINTE = 4;

/**
 * Ce que chaque facteur ajoute au niveau.
 *
 * Ces trois nombres sont un étalonnage, pas une vérité : ils ont été réglés
 * pour que le catalogue s'étale sur toute l'échelle plutôt que de se tasser
 * entre 7 et 9. Les changer redistribue tous les niveaux d'un coup, ce qui est
 * exactement ce qu'on veut pouvoir faire quand le répertoire s'élargit.
 */
const PAR_NOTE_PAR_SECONDE = 1.35;
const PAR_POINTE = 0.55;
const PAR_DOUBLE = 4;

/** La densité de pointe : la meilleure fenêtre de quatre secondes. */
function pointeDe(notes: readonly NoteDeVoie[], duree: number): number {
  if (notes.length === 0 || duree <= FENETRE_POINTE) return 0;
  let pointe = 0;
  // On avance seconde par seconde : plus fin ne changerait pas le chiffre
  // affiché, et la carte la plus longue tient en deux cents pas.
  for (let t = 0; t + FENETRE_POINTE <= duree; t += 1) {
    let compte = 0;
    for (const n of notes) {
      if (n.instant >= t && n.instant < t + FENETRE_POINTE) compte += 1;
    }
    if (compte > pointe) pointe = compte;
  }
  return pointe / FENETRE_POINTE;
}

/** La part des instants frappés sur deux voies à la fois. */
function partDesDoubles(notes: readonly NoteDeVoie[]): number {
  if (notes.length === 0) return 0;
  const parInstant = new Map<number, number>();
  for (const n of notes) {
    const cle = Math.round(n.instant * 1000);
    parInstant.set(cle, (parInstant.get(cle) ?? 0) + 1);
  }
  let doubles = 0;
  for (const compte of parInstant.values()) if (compte >= 2) doubles += 1;
  return doubles / parInstant.size;
}

/**
 * Le niveau d'une carte déjà taillée.
 *
 * Rendu arrondi, parce qu'un niveau à virgule ne veut rien dire pour un joueur
 * et que l'échelle entière est déjà assez fine pour ranger douze morceaux.
 */
export function niveauDe(notes: readonly NoteDeVoie[], duree: number): number {
  if (notes.length === 0 || duree <= 0) return NIVEAU_MIN;

  const moyenne = notes.length / duree;
  const pointe = pointeDe(notes, duree);
  const doubles = partDesDoubles(notes);

  const brut = 1
    + PAR_NOTE_PAR_SECONDE * moyenne
    + PAR_POINTE * Math.max(0, pointe - moyenne)
    + PAR_DOUBLE * doubles;

  return Math.min(NIVEAU_MAX, Math.max(NIVEAU_MIN, Math.round(brut)));
}
