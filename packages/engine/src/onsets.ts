/**
 * Trouver les attaques d'un enregistrement, et en faire une partition.
 *
 * ─── POURQUOI CE FICHIER EXISTE ─────────────────────────────────────────────
 *
 * Les morceaux de la maison sont écrits note à note, donc on sait où tomber.
 * Un enregistrement, non : il faut le *lire*. Ce module fait ce travail à
 * partir du son seul, et il vit dans le moteur — pur, sans Web Audio — parce
 * que c'est la seule façon de le tester sur des signaux fabriqués pour lui,
 * plutôt que d'écouter en espérant.
 *
 * ─── LE FLUX SPECTRAL, ET RIEN DE PLUS COMPLIQUÉ ────────────────────────────
 *
 * Une attaque, c'est de l'énergie qui **apparaît** : entre deux fenêtres
 * successives, des fréquences qui n'étaient pas là se mettent à sonner. On
 * mesure donc, pour chaque fenêtre, la somme des **hausses** d'amplitude par
 * bande — les baisses ne comptent pas, une note qui s'éteint n'est pas une
 * attaque. C'est la « spectral flux with half-wave rectification », et sur de
 * la musique à batterie elle suffit largement ; les méthodes plus fines
 * servent à détecter l'archet d'un violon, ce dont aucun jeu de rythme n'a
 * jamais eu besoin.
 *
 * Le seuil est **glissant** : la médiane locale du flux, majorée d'une marge.
 * Un seuil fixe donnerait toutes les attaques d'un passage fort et aucune d'un
 * passage doux, ce qui est exactement ce qu'on ne veut pas — le joueur ne
 * comprend pas pourquoi le jeu l'ignore pendant le couplet.
 */

/** Taille de fenêtre d'analyse. Puissance de deux : la FFT l'exige. */
export const FENETRE = 1024;
/** Décalage entre deux fenêtres. 512 à 44,1 kHz = une mesure toutes les 11,6 ms. */
export const SAUT = 512;

/**
 * Une FFT itérative en place, sur des tableaux séparés pour le réel et
 * l'imaginaire.
 *
 * Écrite ici plutôt qu'empruntée : c'est trente lignes, cela évite une
 * dépendance dans un paquet qui n'en a aucune, et surtout cela reste lisible —
 * les bibliothèques de FFT sont optimisées au point d'être illisibles, ce qui
 * est un mauvais compromis pour du code qu'on relira dans six mois.
 */
export function fft(reel: Float64Array, imag: Float64Array): void {
  const n = reel.length;

  // Permutation binaire inversée : on met chaque échantillon à la place où
  // l'algorithme papillon l'attend.
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; (j & bit) !== 0; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [reel[i], reel[j]] = [reel[j] as number, reel[i] as number];
      [imag[i], imag[j]] = [imag[j] as number, imag[i] as number];
    }
  }

  for (let taille = 2; taille <= n; taille <<= 1) {
    const angle = (-2 * Math.PI) / taille;
    const cosPas = Math.cos(angle);
    const sinPas = Math.sin(angle);
    for (let debut = 0; debut < n; debut += taille) {
      let cos = 1;
      let sin = 0;
      for (let k = 0; k < taille / 2; k += 1) {
        const i = debut + k;
        const j = i + taille / 2;
        const tr = (reel[j] as number) * cos - (imag[j] as number) * sin;
        const ti = (reel[j] as number) * sin + (imag[j] as number) * cos;
        reel[j] = (reel[i] as number) - tr;
        imag[j] = (imag[i] as number) - ti;
        reel[i] = (reel[i] as number) + tr;
        imag[i] = (imag[i] as number) + ti;
        const suivant = cos * cosPas - sin * sinPas;
        sin = cos * sinPas + sin * cosPas;
        cos = suivant;
      }
    }
  }
}

/** Le résultat d'une analyse : une valeur de flux toutes les `SAUT` échantillons. */
export interface Flux {
  /** Hausse d'énergie par fenêtre. */
  readonly valeurs: Float64Array;
  /** Centre de gravité du spectre, par fenêtre : sert à choisir la voie. */
  readonly brillance: Float64Array;
  /** Secondes entre deux valeurs. */
  readonly pas: number;
}

/**
 * Le flux spectral d'un signal mono.
 *
 * La fenêtre de Hann évite que les bords de chaque tranche ne créent des
 * fréquences qui n'existent pas — sans elle, la coupure elle-même ressemble à
 * une attaque, et l'on détecterait un onset toutes les 11 millisecondes.
 */
export function fluxSpectral(signal: Float64Array, tauxEchantillonnage: number): Flux {
  const nbFenetres = Math.max(0, Math.floor((signal.length - FENETRE) / SAUT) + 1);
  const valeurs = new Float64Array(nbFenetres);
  const brillance = new Float64Array(nbFenetres);
  const demi = FENETRE / 2;

  const hann = new Float64Array(FENETRE);
  for (let i = 0; i < FENETRE; i += 1) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FENETRE - 1)));
  }

  const reel = new Float64Array(FENETRE);
  const imag = new Float64Array(FENETRE);
  let precedent = new Float64Array(demi);

  for (let f = 0; f < nbFenetres; f += 1) {
    const debut = f * SAUT;
    for (let i = 0; i < FENETRE; i += 1) {
      reel[i] = (signal[debut + i] ?? 0) * (hann[i] as number);
      imag[i] = 0;
    }
    fft(reel, imag);

    const spectre = new Float64Array(demi);
    let somme = 0;
    let pondere = 0;
    let hausse = 0;

    for (let k = 0; k < demi; k += 1) {
      const amp = Math.hypot(reel[k] as number, imag[k] as number);
      spectre[k] = amp;
      somme += amp;
      pondere += amp * k;
      // Seules les hausses comptent : une note qui s'éteint n'est pas une
      // attaque, et compter la valeur absolue doublerait chaque évènement.
      const delta = amp - (precedent[k] as number);
      if (delta > 0) hausse += delta;
    }

    valeurs[f] = hausse;
    brillance[f] = somme > 0 ? (pondere / somme) * (tauxEchantillonnage / FENETRE) : 0;
    precedent = spectre;
  }

  return { valeurs, brillance, pas: SAUT / tauxEchantillonnage };
}

/** La médiane d'une tranche, sans copier tout le tableau. */
function medianeLocale(v: Float64Array, centre: number, rayon: number): number {
  const debut = Math.max(0, centre - rayon);
  const fin = Math.min(v.length, centre + rayon + 1);
  const tranche = Array.from(v.slice(debut, fin)).sort((a, b) => a - b);
  const m = tranche.length >> 1;
  return tranche.length % 2 === 1
    ? (tranche[m] as number)
    : ((tranche[m - 1] as number) + (tranche[m] as number)) / 2;
}

export interface Onset {
  /** Secondes depuis le début. */
  readonly instant: number;
  /** Force relative de l'attaque, pour trier par importance. */
  readonly force: number;
  /** Centre de gravité du spectre à cet instant, en hertz. */
  readonly brillance: number;
}

export interface ReglagesOnsets {
  /** Combien de fenêtres de part et d'autre pour la médiane glissante. */
  readonly rayon?: number;
  /** De combien il faut dépasser la médiane locale. */
  readonly marge?: number;
  /** Deux attaques plus proches que cela n'en font qu'une. */
  readonly ecartMin?: number;
  /** Part du flux maximal en dessous de laquelle rien n'est une attaque. */
  readonly plancher?: number;
}

/**
 * Les attaques d'un signal.
 *
 * Le maximum local est exigé en plus du seuil : sans lui, une attaque un peu
 * étalée déclenche trois fenêtres de suite et l'on obtient trois notes là où
 * l'oreille en entend une.
 */
export function detecterOnsets(flux: Flux, reglages: ReglagesOnsets = {}): Onset[] {
  const rayon = reglages.rayon ?? 12;
  const marge = reglages.marge ?? 1.6;
  const ecartMin = reglages.ecartMin ?? 0.09;
  const plancher = reglages.plancher ?? 0.08;

  /*
   * Le plancher global, et les deux défauts qu'il répare.
   *
   * Le seuil glissant seul ne suffit pas, dans les deux sens :
   *
   * - dans un passage **silencieux**, la médiane locale vaut zéro, et un seuil
   *   à zéro accepte n'importe quel frémissement — ou, si l'on se protège en
   *   refusant les seuils nuls, refuse *toutes* les attaques du passage. Les
   *   deux sont faux, et le second ne se voit jamais sur de la vraie musique,
   *   qui a toujours du fond ;
   * - dans un son **continu**, le bruit numérique de la fenêtre de Hann crée
   *   des maxima locaux réguliers qu'un seuil relatif finit par accepter. Une
   *   note tenue devenait treize attaques.
   *
   * Une attaque doit donc dépasser une fraction du flux le plus fort du
   * morceau. C'est ce que fait l'oreille : elle juge un accent par rapport au
   * morceau entier, pas seulement par rapport à son voisinage immédiat.
   */
  let maximum = 0;
  for (const v of flux.valeurs) if (v > maximum) maximum = v;
  const absolu = maximum * plancher;

  const onsets: Onset[] = [];
  let dernier = -Infinity;

  for (let f = 1; f < flux.valeurs.length - 1; f += 1) {
    const v = flux.valeurs[f] as number;
    if (v < absolu || absolu === 0) continue;
    if (v <= (flux.valeurs[f - 1] as number) || v < (flux.valeurs[f + 1] as number)) continue;

    const seuil = Math.max(medianeLocale(flux.valeurs, f, rayon) * marge, absolu);
    if (v < seuil) continue;

    const instant = f * flux.pas;
    if (instant - dernier < ecartMin) continue;

    dernier = instant;
    onsets.push({ instant, force: v / seuil, brillance: flux.brillance[f] as number });
  }
  return onsets;
}
