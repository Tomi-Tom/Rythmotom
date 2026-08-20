/**
 * Où se trouve une note sur la piste, à un instant donné.
 *
 * ─── LA VITESSE SE RÈGLE EN SECONDES, PAS EN PIXELS ─────────────────────────
 *
 * Une vitesse en pixels par seconde donne un jeu différent sur chaque écran :
 * la même note arrive en une seconde sur un téléphone et en trois sur un
 * moniteur, donc on la lit trois fois plus tôt. Ce qu'on veut garder constant,
 * c'est **le temps d'anticipation** — combien de secondes de musique le joueur
 * voit venir — et la hauteur de l'écran s'y adapte, pas l'inverse.
 *
 * Une seconde et demie est le réglage de départ : c'est à peu près la durée
 * d'une mesure à 160 à la noire, donc on voit toujours la phrase en cours.
 *
 * ─── LA FRACTION PLUTÔT QUE LE PIXEL ────────────────────────────────────────
 *
 * Ce fichier ne rend jamais une coordonnée. Il rend une fraction : 0 quand la
 * note entre par le haut, 1 quand elle atteint la ligne de frappe, au-delà de 1
 * quand elle l'a dépassée. Le client multiplie par ce qu'il veut. C'est ce qui
 * permet de tester le défilement sans canvas, et de changer la mise en page
 * sans toucher au temps.
 */

/** Secondes de musique visibles entre le haut de la piste et la ligne de frappe. */
export const ANTICIPATION_DEFAUT = 1.5;

/**
 * Bornes du réglage offert au joueur.
 *
 * Descendue deux fois : de 0,7 à 0,4, puis à 0,25 seconde, soit ×6.
 *
 * **Accélérer le défilement est la seule façon d'aérer une carte dense**, et
 * c'est aussi la seule qui ne retire aucune note. Deux notes séparées de Δt
 * sont écartées à l'écran de `Δt / anticipation × hauteur` pixels : diviser
 * l'anticipation par six multiplie l'écartement par six. Sur une carte à sept
 * notes par seconde, ×1 donne un mur où les pastilles se recouvrent, et l'ordre
 * des colonnes devient illisible.
 *
 * **Cela ne déplace aucune frappe.** L'instant de chaque note vient de la carte
 * et de l'horloge audio ; l'anticipation ne décide que de la distance parcourue
 * à l'écran avant d'y arriver. C'est vérifié par un test, parce que c'est la
 * première inquiétude qu'on a en touchant ce réglage.
 */
export const ANTICIPATION_MIN = 0.25;
export const ANTICIPATION_MAX = 3;

/**
 * La vitesse affichée, façon borne : ×1 est le réglage par défaut.
 *
 * Personne ne raisonne en « secondes de musique visibles » ; tout le monde
 * raisonne en « c'est trop lent, monte d'un cran ». La vitesse est l'inverse de
 * l'anticipation, ramenée à 1 pour le réglage d'usine.
 */
export const vitesseDe = (anticipation: number): number =>
  ANTICIPATION_DEFAUT / anticipation;

export const anticipationDe = (vitesse: number): number =>
  ANTICIPATION_DEFAUT / vitesse;

/** Les crans proposés, en vitesse. Réguliers à l'œil, pas à la seconde. */
export const VITESSES: readonly number[] = [
  0.5, 0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.4, 2.8, 3.25, 3.75, 4.5, 5.2, 6,
];

/**
 * De 0 (entrée en haut) à 1 (ligne de frappe). Au-delà, la note est passée.
 *
 * La valeur est **négative** avant l'entrée en scène : le client s'en sert pour
 * ne rien dessiner, plutôt que de recevoir un zéro qui collerait toutes les
 * notes à venir contre le bord haut.
 */
export const avancementDe = (
  instantNote: number,
  maintenant: number,
  anticipation: number = ANTICIPATION_DEFAUT,
): number => 1 - (instantNote - maintenant) / anticipation;

/** La note est-elle à dessiner ? Un peu au-delà de la ligne, le temps de la voir sortir. */
export const visible = (avancement: number, marge = 0.08): boolean =>
  avancement >= 0 && avancement <= 1 + marge;

/**
 * L'index de la première note encore visible.
 *
 * Les notes étant triées, tout ce qui précède est sorti de l'écran pour de bon.
 * Le client garde ce curseur d'une image à l'autre : sans lui, chaque image
 * repart du début du morceau et le coût de dessin croît avec la durée jouée —
 * ce qui se voit exactement là où il ne faut pas, c'est-à-dire à la fin.
 */
export function avancerCurseur(
  instants: readonly number[],
  curseur: number,
  maintenant: number,
  anticipation: number = ANTICIPATION_DEFAUT,
): number {
  let i = curseur;
  while (i < instants.length && !visible(avancementDe(instants[i] as number, maintenant, anticipation))
    && (instants[i] as number) < maintenant) {
    i += 1;
  }
  return i;
}
