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

/** Bornes du réglage offert au joueur. */
export const ANTICIPATION_MIN = 0.7;
export const ANTICIPATION_MAX = 3;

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
