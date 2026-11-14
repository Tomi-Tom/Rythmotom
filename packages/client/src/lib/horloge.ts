/**
 * L'horloge du **dessin** : celle du son, lissée.
 *
 * ─── POURQUOI ───────────────────────────────────────────────────────────────
 *
 * `AudioContext.currentTime` n'avance pas en continu : le moteur audio publie
 * son heure par blocs (512 échantillons, 10,7 ms à 48 kHz). D'une image à
 * l'autre, elle avance donc de 10,7, 16, 21,3 ou 32 ms au lieu de 16,7. À la
 * vitesse ×6, une languette dessinée sur cette heure brute saute d'une
 * quinzaine de pixels d'une image à l'autre : elle avance par à-coups.
 *
 * ─── COMMENT ────────────────────────────────────────────────────────────────
 *
 * À chaque image, on prédit l'heure audio à partir de la précédente et du
 * temps écoulé sur l'horloge de l'écran (`performance.now()`), qui, elle, est
 * continue. Puis on **recale** la prédiction sur une référence :
 *
 * - `getOutputTimestamp()` quand le navigateur le donne : un couple (heure
 *   audio, heure écran) mesuré ensemble, qu'on prolonge jusqu'à maintenant ;
 * - à défaut, `currentTime` brut, dont les paliers se moyennent.
 *
 * Le recalage est partiel (une fraction de l'écart par image) : les paliers
 * de la référence disparaissent, et la dérive entre les deux horloges (jusqu'à
 * 0,1 ms par seconde, mesurée) est rattrapée en continu, jamais extrapolée
 * depuis un seul point. Un écart franc (suspension, reprise, saut) fait
 * sauter l'horloge d'un coup : mieux vaut un saut qu'une glissade.
 *
 * L'heure rendue ne recule jamais, et elle reste dans le référentiel de
 * `currentTime` : le reste du code (origine du morceau, latence de sortie)
 * n'a pas à savoir qu'elle est lissée.
 *
 * ─── CE QU'ELLE NE FAIT PAS ─────────────────────────────────────────────────
 *
 * Elle ne juge rien. Le jugement lit toujours `currentTime` au moment du geste
 * (corrigé de l'attente de l'évènement) : lisser l'heure du juge reviendrait à
 * le rendre dépendant de la cadence d'affichage.
 */

/** Ce dont l'horloge a besoin d'un contexte audio. */
export interface SourceAudio {
  readonly currentTime: number;
  readonly state?: string;
  readonly baseLatency?: number;
  getOutputTimestamp?: () => { contextTime?: number; performanceTime?: number };
}

/** La part de l'écart rattrapée à chaque image. */
const RAPPEL = 0.12;

/** Au-delà de cet écart, on ne glisse plus : on saute. */
const SAUT = 0.05;

export interface HorlogeLissee {
  /**
   * L'heure audio lissée, dans le référentiel de `currentTime`, en secondes.
   * `quand` : l'heure de l'image (le temps passé à `requestAnimationFrame`),
   * pour que deux images espacées de 16,7 ms avancent d'autant.
   */
  lire(quand?: number): number;
}

/**
 * Prolonge le dernier horodatage de sortie jusqu'à maintenant, et le ramène
 * dans le référentiel de `currentTime`.
 *
 * `getOutputTimestamp()` donne l'heure du son **qui sort**, plus tôt que
 * `currentTime` de la latence de sortie. On rajoute donc cette avance pour
 * rester comparable à `currentTime` : c'est l'écart moyen entre les deux,
 * mesuré au fil des images, qui la donne.
 */
function referenceDeSortie(ctx: SourceAudio, maintenant: number): number | null {
  const o = ctx.getOutputTimestamp?.();
  if (o === undefined) return null;
  const { contextTime, performanceTime } = o;
  if (typeof contextTime !== 'number' || typeof performanceTime !== 'number') return null;
  // Pas encore d'horodatage (contexte qui démarre) : zéro des deux côtés.
  if (contextTime <= 0 || performanceTime <= 0) return null;
  const ecoule = (maintenant - performanceTime) / 1000;
  // Un horodatage vieux de plus d'un tiers de seconde ne vaut plus rien.
  if (ecoule < -0.05 || ecoule > 0.35) return null;
  return contextTime + ecoule;
}

export function creerHorlogeLissee(
  ctx: SourceAudio,
  maintenant: () => number = () => performance.now(),
): HorlogeLissee {
  let heure: number | null = null;
  let quand = 0;
  /** L'avance moyenne de `currentTime` sur la sortie : de quoi les comparer. */
  let avance: number | null = null;

  return {
    lire(image) {
      const t = image ?? maintenant();
      const brut = ctx.currentTime;

      // Contexte suspendu (onglet caché, pause) : le temps du jeu s'arrête,
      // l'horloge de l'écran continue. On suit l'heure brute, sans prédire.
      if (ctx.state !== undefined && ctx.state !== 'running') {
        heure = heure === null ? brut : Math.max(heure, brut);
        quand = t;
        return heure;
      }

      // La référence : la sortie prolongée, ramenée au référentiel de `currentTime`.
      let reference = brut;
      const sortie = referenceDeSortie(ctx, t);
      if (sortie !== null) {
        const ecart = brut - sortie;
        avance = avance === null ? ecart : avance + (ecart - avance) * 0.02;
        reference = sortie + avance;
      }

      if (heure === null) {
        heure = reference;
        quand = t;
        return heure;
      }

      const prevue = heure + Math.max(0, t - quand) / 1000;
      const erreur = reference - prevue;
      const suivante = Math.abs(erreur) > SAUT ? reference : prevue + erreur * RAPPEL;
      // Jamais en arrière : une languette qui recule se voit plus qu'un à-coup.
      heure = Math.max(heure, suivante);
      quand = t;
      return heure;
    },
  };
}
