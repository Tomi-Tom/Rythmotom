/**
 * L'analyse d'un morceau apporté par le joueur, dans un fil séparé.
 *
 * ─── POURQUOI UN OUVRIER ────────────────────────────────────────────────────
 *
 * Analyser trois minutes de musique demande quelques secondes : une transformée
 * de Fourier toutes les onze millisecondes, puis deux cents calages de grille.
 * Fait sur le fil principal, cela **gèle la page** — pas de défilement, pas de
 * bouton, pas même le curseur d'attente qui tourne. Un écran figé pendant huit
 * secondes se lit comme un plantage, et l'on recharge.
 *
 * Le fil séparé rend la page vivante pendant le calcul, et permet d'afficher
 * une progression honnête. Web Audio n'y est pas disponible : le décodage et le
 * rééchantillonnage restent donc dehors, et l'on ne transmet ici qu'un tableau
 * de nombres — transféré, non copié.
 *
 * ─── C'EST LE MÊME MOTEUR QUE HORS LIGNE ────────────────────────────────────
 *
 * Rien ici n'est propre à l'import : ce sont les fonctions de `scripts/
 * analyser.mjs`, appelées dans le même ordre. Un morceau apporté par le joueur
 * reçoit exactement le traitement des douze bandes du catalogue, ce qui est la
 * seule façon d'être sûr qu'il se jouera pareil.
 */

import {
  chercherTempoLibre, construireCarte, detecterOnsets, dureeSubdivision, fluxSpectral,
  NB_VOIES, type NoteCarte,
} from '@rythmotom/engine';

/** La densité d'attaques visée, comme dans le script hors ligne. */
const DENSITE_VISEE = 6.5;
const MARGES = [1.02, 1.06, 1.1, 1.15, 1.3, 1.5, 1.7, 1.9, 2.1, 2.4, 2.8, 3.2];

/**
 * Binaire d'abord, ternaire ensuite.
 *
 * Un morceau en shuffle ne se signale pas : il s'analyse simplement mal, et
 * l'on met ça sur le compte du détecteur. Sur *The Lab*, une grille à quatre
 * donnait 72 % d'accord et une grille à trois 97 %. On essaie donc les deux et
 * l'on garde celle qui accroche — sans quoi un morceau sur cinq apporté par le
 * joueur donnerait une carte pleine de trous, pour une raison invisible.
 */
const SUBDIVISIONS = [4, 3];

export interface DemandeAnalyse {
  readonly signal: Float64Array;
  readonly taux: number;
}

export interface Avancement {
  readonly sorte: 'avancement';
  readonly etape: string;
  /** La part de l'analyse faite, de 0 à 1 : de quoi afficher un pourcentage. */
  readonly fraction: number;
}

export interface Resultat {
  readonly sorte: 'fait';
  readonly tempoBpm: number;
  readonly subdivision: number;
  readonly offset: number;
  readonly duree: number;
  /** Part des attaques tombant sur la grille : en dessous de 0,6, c'est raté. */
  readonly accord: number;
  readonly notes: readonly NoteCarte[];
}

export interface Echec {
  readonly sorte: 'echec';
  readonly raison: string;
}

export type ReponseAnalyse = Avancement | Resultat | Echec;

/*
 * Le pourcentage : chaque étape a sa part, mesurée sur un morceau d'une
 * minute (spectre ≈ 45 %, attaques ≈ 25 %, grille ≈ 20 %, le reste ≈ 10 %).
 * Les étapes à boucle (douze marges, deux grilles) avancent à l'intérieur de
 * leur part. Ce n'est pas une horloge : c'est assez pour voir que ça avance.
 */
const dire = (etape: string, fraction: number): void => {
  const message: Avancement = { sorte: 'avancement', etape, fraction };
  postMessage(message);
};

onmessage = (ev: MessageEvent<DemandeAnalyse>) => {
  const { signal, taux } = ev.data;
  try {
    const duree = signal.length / taux;

    dire('lecture du spectre', 0.05);
    const flux = fluxSpectral(signal, taux);

    dire('recherche des attaques', 0.5);
    const tenter = (subdivision: number, debut: number, part: number) => {
      // L'écart minimal suit un tempo supposé rapide : on ne connaît pas encore
      // celui du morceau, et trop serrer ici couperait les doubles-croches d'un
      // titre à 200.
      const ecartMin = dureeSubdivision(200, subdivision) * 0.9;
      let trouvees = detecterOnsets(flux, { marge: MARGES[0] as number, ecartMin });
      let meilleurEcart = Infinity;
      for (const [i, marge] of MARGES.entries()) {
        dire(subdivision === SUBDIVISIONS[0] ? 'recherche des attaques' : 'calage de la grille',
          debut + (part * i) / MARGES.length);
        const essai = detecterOnsets(flux, { marge, ecartMin });
        const ecart = Math.abs(essai.length / duree - DENSITE_VISEE);
        if (ecart < meilleurEcart) {
          meilleurEcart = ecart;
          trouvees = essai;
        }
      }
      return trouvees;
    };

    const onsets = tenter(SUBDIVISIONS[0] as number, 0.5, 0.2);

    if (onsets.length < 20) {
      const echec: Echec = {
        sorte: 'echec',
        raison: 'Ce fichier n’a presque pas d’attaques détectables — un morceau '
          + 'sans percussions nettes ne donne pas une carte jouable.',
      };
      postMessage(echec);
      return;
    }

    dire('calage de la grille', 0.7);
    let subdivision = SUBDIVISIONS[0] as number;
    let attaques = onsets;
    let tempo = chercherTempoLibre(onsets, subdivision);
    for (const s of SUBDIVISIONS.slice(1)) {
      const autres = tenter(s, 0.78, 0.1);
      dire('calage de la grille', 0.88);
      const essai = chercherTempoLibre(autres, s);
      if (essai.accord > tempo.accord + 0.01) {
        tempo = essai;
        subdivision = s;
        attaques = autres;
      }
    }

    if (tempo.accord < 0.6) {
      const echec: Echec = {
        sorte: 'echec',
        raison: `Seules ${Math.round(tempo.accord * 100)} % des attaques tombent sur une `
          + 'grille régulière. Le morceau n’a pas de pulsation stable : le jeu jugerait '
          + 'faux une frappe juste.',
      };
      postMessage(echec);
      return;
    }

    dire('construction de la carte', 0.96);
    const notes = construireCarte(attaques, {
      bpm: tempo.bpm, subdivision, offset: tempo.offset, nbVoies: NB_VOIES,
    });

    const fait: Resultat = {
      sorte: 'fait',
      tempoBpm: tempo.bpm,
      subdivision,
      offset: tempo.offset,
      duree,
      accord: tempo.accord,
      notes,
    };
    postMessage(fait);
  } catch (e) {
    const echec: Echec = {
      sorte: 'echec',
      raison: e instanceof Error ? e.message : 'analyse impossible',
    };
    postMessage(echec);
  }
};
