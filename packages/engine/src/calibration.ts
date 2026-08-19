/**
 * La correction de latence, et pourquoi elle n'est pas une option.
 *
 * Entre le doigt et le tympan, il y a le navigateur, le système, le pilote, et
 * parfois un casque Bluetooth qui ajoute à lui seul cent à deux cents
 * millisecondes. Un joueur non corrigé tape « juste » et se voit dire qu'il est
 * en retard sur toutes les notes du morceau — et il en conclura que c'est lui.
 *
 * ─── LA MÉDIANE, ET PAS LA MOYENNE ──────────────────────────────────────────
 *
 * Sur huit frappes, il y en aura une où l'on aura été distrait. Une seule
 * valeur aberrante déplace la moyenne de plusieurs dizaines de millisecondes,
 * c'est-à-dire d'une fenêtre entière de jugement, et le réglage devient pire
 * que pas de réglage. La médiane ne bouge pas. C'est le seul endroit du dépôt
 * où cette distinction change quelque chose, et c'est ici qu'elle est écrite.
 *
 * On jette en plus les frappes trop loin du temps — au-delà d'une demi-noire,
 * ce n'est plus une frappe imprécise mais une frappe sur un autre temps.
 */

/**
 * Au-delà, la frappe visait un autre temps : on l'écarte.
 *
 * Le métronome de calibration bat à 100 à la noire, soit 600 ms de période :
 * passé 300 ms d'écart, la frappe est plus près du temps suivant que de celui
 * qu'elle visait, et l'intégrer tirerait le réglage vers un demi-temps.
 */
export const ECART_ABERRANT = 0.3;

/** Combien de frappes retenues il faut avant d'accorder un réglage. */
export const FRAPPES_MINIMUM = 5;

/**
 * Bornes du réglage, en secondes.
 *
 * Elles sont **plus serrées** que `ECART_ABERRANT`, et c'est ce qui leur donne
 * un rôle : le filtre écarte une frappe isolée, ces bornes rejettent une
 * *série entière* qui décalerait de plus d'un quart de seconde. Une latence
 * pareille existe — un casque Bluetooth bon marché — mais elle rend le jeu
 * injouable de toute façon, et il vaut mieux le dire que la corriger en
 * silence. Des bornes plus larges que le filtre seraient du code mort.
 */
export const DECALAGE_MIN = -0.25;
export const DECALAGE_MAX = 0.25;

export interface Calibration {
  /** Secondes à retrancher de chaque frappe. Positif : le joueur tape en retard. */
  readonly decalage: number;
  /** Combien de frappes ont servi, une fois les aberrantes écartées. */
  readonly retenues: number;
  /** L'écart type des frappes retenues : la régularité, pas la justesse. */
  readonly dispersion: number;
}

/** Aucun réglage : ce que vaut un joueur qui n'a pas calibré. */
export const SANS_CALIBRATION: Calibration = { decalage: 0, retenues: 0, dispersion: 0 };

export const median = (valeurs: readonly number[]): number => {
  if (valeurs.length === 0) return 0;
  const tri = [...valeurs].sort((a, b) => a - b);
  const milieu = tri.length >> 1;
  return tri.length % 2 === 1
    ? (tri[milieu] as number)
    : ((tri[milieu - 1] as number) + (tri[milieu] as number)) / 2;
};

/**
 * Le réglage déduit d'une série d'écarts signés, en secondes.
 *
 * Rend `SANS_CALIBRATION` plutôt qu'un réglage douteux quand il reste trop peu
 * de frappes : un mauvais réglage est pire que pas de réglage, parce qu'il est
 * invisible et qu'on ne le remet pas en cause.
 */
export function calibrer(ecarts: readonly number[]): Calibration {
  const retenus = ecarts.filter((e) => Math.abs(e) <= ECART_ABERRANT);
  if (retenus.length < FRAPPES_MINIMUM) return SANS_CALIBRATION;

  const decalage = median(retenus);
  if (decalage < DECALAGE_MIN || decalage > DECALAGE_MAX) return SANS_CALIBRATION;

  const moyenne = retenus.reduce((s, e) => s + e, 0) / retenus.length;
  const variance = retenus.reduce((s, e) => s + (e - moyenne) ** 2, 0) / retenus.length;

  return { decalage, retenues: retenus.length, dispersion: Math.sqrt(variance) };
}

/** L'instant d'une frappe, une fois le réglage appliqué. */
export const corriger = (instant: number, c: Calibration): number => instant - c.decalage;
