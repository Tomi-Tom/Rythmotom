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
 * Le métronome de calibration bat à 80 à la noire, soit 750 ms de période :
 * passé 375 ms d'écart, la frappe est plus près du temps suivant que de celui
 * qu'elle visait, et l'intégrer tirerait le réglage vers un demi-temps.
 */
export const ECART_ABERRANT = 0.375;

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
  /**
   * La latence de sortie annoncée par le navigateur (`outputLatency`) au moment
   * du réglage, en secondes. Absente quand le navigateur ne l'annonce pas, ou
   * pour un réglage rangé avant qu'on la retienne. Sert à `suivreLaSortie`.
   */
  readonly sortie?: number;
}

/**
 * Pourquoi un réglage a été refusé.
 *
 * L'écran disait « trop peu de frappes » au joueur qui en avait tapé huit et
 * dont le casque avait 280 ms de retard : il ne pouvait rien y faire, faute de
 * savoir ce qui n'allait pas. Les deux causes appellent deux réponses.
 */
export const REFUS = {
  /** Trop peu de frappes une fois les aberrantes écartées : recommencer. */
  TROP_PEU: 'trop-peu',
  /** La série est régulière, mais décalée au-delà des bornes : changer de sortie. */
  HORS_BORNES: 'hors-bornes',
} as const;

export type Refus = (typeof REFUS)[keyof typeof REFUS];

/**
 * Ce que rend `calibrer` : un réglage, plus de quoi expliquer un refus.
 *
 * C'est encore une `Calibration` — un refus vaut « aucun réglage » (décalage
 * nul, `retenues` à zéro) — si bien qu'un appelant qui ne regarde pas la raison
 * se comporte comme avant.
 */
export interface Mesure extends Calibration {
  /** `null` si le réglage est accordé. */
  readonly refus: Refus | null;
  /**
   * La médiane des frappes retenues, même refusée : pour pouvoir dire au joueur
   * « votre sortie a 280 ms de retard ». Zéro s'il n'en reste aucune.
   */
  readonly mediane: number;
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
 * Rend « aucun réglage » plutôt qu'un réglage douteux quand il reste trop peu
 * de frappes, ou que la série sort des bornes : un mauvais réglage est pire
 * que pas de réglage, parce qu'il est invisible et qu'on ne le remet pas en
 * cause. Mais il dit pourquoi, dans `refus`.
 *
 * `sortie` est la latence de sortie annoncée par le navigateur à ce moment,
 * retenue avec le réglage pour que `suivreLaSortie` puisse l'ajuster plus tard.
 */
export function calibrer(ecarts: readonly number[], sortie?: number): Mesure {
  const retenus = ecarts.filter((e) => Math.abs(e) <= ECART_ABERRANT);
  const mediane = median(retenus);
  if (retenus.length < FRAPPES_MINIMUM) {
    return { ...SANS_CALIBRATION, refus: REFUS.TROP_PEU, mediane };
  }
  if (mediane < DECALAGE_MIN || mediane > DECALAGE_MAX) {
    return { ...SANS_CALIBRATION, refus: REFUS.HORS_BORNES, mediane };
  }

  const moyenne = retenus.reduce((s, e) => s + e, 0) / retenus.length;
  const variance = retenus.reduce((s, e) => s + (e - moyenne) ** 2, 0) / retenus.length;

  return {
    decalage: mediane,
    retenues: retenus.length,
    dispersion: Math.sqrt(variance),
    ...(sortie !== undefined && Number.isFinite(sortie) ? { sortie } : {}),
    refus: null,
    mediane,
  };
}

/**
 * En deçà, un changement de latence de sortie est du bruit.
 *
 * La valeur annoncée flotte de quelques millisecondes d'une partie à l'autre
 * sur la même sortie ; un vrai changement (haut-parleurs → casque sans fil) se
 * compte en dizaines, voire en centaines.
 */
export const ECART_SORTIE = 0.02;

export interface Suivi {
  /** Le réglage à appliquer : l'ancien tel quel, ou ajusté à la nouvelle sortie. */
  readonly calibration: Calibration;
  /** Ce qui a été ajouté au décalage, en secondes (zéro si rien n'a bougé). */
  readonly ajout: number;
  /** Vrai si l'ajustement a buté sur les bornes du réglage. */
  readonly borne: boolean;
}

/**
 * Le réglage, ajusté si la sortie audio a changé depuis qu'on l'a fait.
 *
 * Le réglage mesure ce qu'on entend, donc la latence de sortie plus le geste
 * du joueur. Si la sortie a pris 150 ms (casque sans fil branché depuis), le
 * joueur frappera 150 ms plus tard : on ajoute la différence, et l'appelant
 * l'annonce (« sortie changée, réglage ajusté de +150 ms »). Sans repère —
 * réglage sans `sortie`, pas de réglage, navigateur muet — on ne devine rien.
 */
export function suivreLaSortie(c: Calibration, sortie: number | undefined): Suivi {
  const inchange: Suivi = { calibration: c, ajout: 0, borne: false };
  if (c.retenues === 0 || c.sortie === undefined) return inchange;
  if (sortie === undefined || !Number.isFinite(sortie)) return inchange;
  const difference = sortie - c.sortie;
  if (Math.abs(difference) < ECART_SORTIE) return inchange;

  const voulu = c.decalage + difference;
  const decalage = Math.min(DECALAGE_MAX, Math.max(DECALAGE_MIN, voulu));
  return {
    calibration: { ...c, decalage, sortie },
    ajout: decalage - c.decalage,
    borne: decalage !== voulu,
  };
}

/** L'instant d'une frappe, une fois le réglage appliqué. */
export const corriger = (instant: number, c: Calibration): number => instant - c.decalage;
