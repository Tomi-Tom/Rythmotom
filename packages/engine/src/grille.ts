/**
 * Caler une grille sur un enregistrement, et en tirer une carte de notes.
 *
 * ─── ON CONNAÎT LE TEMPO, PAS LE DÉPART ─────────────────────────────────────
 *
 * Le catalogue donne le tempo de chaque morceau, ce qui épargne la partie la
 * plus fragile de l'exercice. Reste à trouver **où** tombe le premier temps :
 * un fichier commence rarement pile sur la mesure, et vingt millisecondes
 * d'écart suffisent à faire tomber toutes les notes à côté.
 *
 * On le cherche par la force : on essaie chaque décalage possible dans une
 * période, et l'on garde celui qui met le plus d'attaques sur la grille. C'est
 * une centaine d'essais sur quelques centaines d'attaques — le calcul est
 * instantané, et il a l'avantage d'être évident à relire.
 *
 * ─── LA QUANTIFICATION EST UNE DÉCISION DE JEU ──────────────────────────────
 *
 * Une attaque détectée à 1,237 s devient une note à 1,250 s, sur la
 * double-croche la plus proche. On perd la vérité du signal et l'on gagne la
 * seule chose qui compte : **un jeu jouable**. Un joueur ne peut pas viser un
 * flottant ; il vise une pulsation, et il a raison — le batteur qui a joué ce
 * morceau visait la même.
 *
 * Une attaque trop loin de toute subdivision est **jetée** plutôt que tirée sur
 * la grille : c'est un bruit, une résonance, un artefact de compression, et
 * l'inviter à la fête donnerait une note que rien ne justifie à l'oreille.
 */

import type { Onset } from './onsets.js';

/** Une note de carte, tirée d'un enregistrement. */
export interface NoteCarte {
  /** Secondes depuis le début du fichier. */
  readonly instant: number;
  /** Position dans la mesure, en subdivisions depuis le début. */
  readonly pas: number;
  /** Voie déduite de la brillance : grave à gauche, aigu à droite. */
  readonly voie: number;
  /** Fin de la tenue ; égale à `instant` pour une frappe simple. */
  readonly fin: number;
  readonly tenue: boolean;
  /** Force de l'attaque, pour choisir quoi garder aux difficultés basses. */
  readonly force: number;
}

export interface Calage {
  /** Secondes avant le premier temps. */
  readonly offset: number;
  /** Part des attaques qui tombent sur la grille, de 0 à 1. */
  readonly accord: number;
  /**
   * Écart moyen des attaques retenues à leur subdivision, en secondes.
   *
   * C'est la **qualité** du calage, là où `accord` n'en donne que la quantité :
   * deux tempos voisins alignent souvent les mêmes attaques, et seul cet écart
   * dit lequel les aligne vraiment.
   */
  readonly serrage: number;
}

/** La durée d'une subdivision, en secondes. */
export const dureeSubdivision = (bpm: number, subdivision: number): number =>
  60 / bpm / subdivision;

/**
 * Cherche le décalage qui aligne le mieux les attaques.
 *
 * `tolerance` est la part d'une subdivision qu'on accepte comme « sur la
 * grille ». Un tiers est le bon compromis : plus large, tous les décalages se
 * valent et la recherche ne décide plus rien ; plus étroit, un morceau joué par
 * des humains n'accroche nulle part.
 */
export function calerGrille(
  onsets: readonly Onset[], bpm: number, subdivision: number, essais = 240,
): Calage {
  const pas = dureeSubdivision(bpm, subdivision);
  const tolerance = pas / 3;
  let meilleur: Calage = { offset: 0, accord: 0, serrage: Infinity };
  let meilleurEcart = Infinity;

  for (let i = 0; i < essais; i += 1) {
    const offset = (i / essais) * pas;
    let sur = 0;
    let somme = 0;
    for (const o of onsets) {
      const depuis = o.instant - offset;
      const ecart = Math.abs(depuis - Math.round(depuis / pas) * pas);
      if (ecart <= tolerance) {
        sur += 1;
        somme += ecart;
      }
    }
    const accord = onsets.length === 0 ? 0 : sur / onsets.length;
    const ecartMoyen = sur === 0 ? Infinity : somme / sur;

    /*
     * À accord égal, on prend le calage le plus **serré**.
     *
     * La tolérance vaut un tiers de subdivision, donc une bonne dizaine
     * d'offsets voisins alignent exactement les mêmes attaques et affichent
     * tous 100 %. Sans ce départage, on garde le premier essayé — qui peut être
     * à un tiers de subdivision du vrai départ, soit trente millisecondes de
     * décalage systématique offertes au joueur.
     */
    if (accord > meilleur.accord
      || (accord === meilleur.accord && ecartMoyen < meilleurEcart)) {
      meilleur = { offset, accord, serrage: ecartMoyen };
      meilleurEcart = ecartMoyen;
    }
  }
  return meilleur;
}

export interface Tempo extends Calage {
  readonly bpm: number;
}

/**
 * Le tempo réel, cherché autour de celui qu'on nous annonce.
 *
 * **Ne jamais croire le tempo déclaré.** Le catalogue d'où viennent ces
 * morceaux donne 142 pour un morceau qui est à 143, et cet unique point d'écart
 * fait dériver la grille d'une double-croche en trente secondes : l'analyse
 * tombait à 68 % d'accord au lieu de 99,8 %, ce qui aurait donné un jeu où les
 * notes arrivent juste au début et n'importe quand à la fin.
 *
 * On balaie donc une fenêtre étroite autour de la valeur annoncée — elle est
 * arrondie, pas inventée — et l'on garde le tempo qui aligne le plus
 * d'attaques. C'est mille fois plus fiable que de faire confiance à un entier
 * saisi à la main, et cela coûte une seconde de calcul.
 */
export function chercherTempo(
  onsets: readonly Onset[], bpmDeclare: number, subdivision: number,
  ecart = 3, pasBpm = 0.1,
): Tempo {
  let meilleur: Tempo = { bpm: bpmDeclare, ...calerGrille(onsets, bpmDeclare, subdivision) };

  for (let bpm = bpmDeclare - ecart; bpm <= bpmDeclare + ecart; bpm += pasBpm) {
    const arrondi = Math.round(bpm * 10) / 10;
    if (arrondi <= 0) continue;
    const calage = calerGrille(onsets, arrondi, subdivision);

    /*
     * À accord égal, on prend le tempo qui serre le mieux.
     *
     * Deux tempos voisins alignent souvent les mêmes attaques : sur vingt
     * secondes, un écart de 0,4 bpm dérive de moins d'une tolérance, donc les
     * deux affichent 100 %. Départager par la proximité au tempo annoncé
     * reviendrait à faire confiance à la valeur qu'on cherche justement à
     * corriger ; l'écart moyen, lui, désigne celui qui tombe réellement juste.
     */
    const mieux = calage.accord > meilleur.accord
      || (calage.accord === meilleur.accord && calage.serrage < meilleur.serrage);

    if (mieux) meilleur = { bpm: arrondi, ...calage };
  }
  return meilleur;
}

/**
 * Le tempo d'un morceau dont personne ne l'a mesuré.
 *
 * On balaie toute la plage utile, puis on affine autour du meilleur candidat.
 * Deux passes plutôt qu'une seule fine : balayer 60 à 200 au dixième de battement
 * coûterait quatorze mille calages là où deux cents suffisent à trouver le bon
 * voisinage.
 *
 * ─── LE PIÈGE DES MULTIPLES ─────────────────────────────────────────────────
 *
 * Un morceau à 90 s'aligne aussi parfaitement sur une grille à 180 — une note
 * sur deux tombe simplement dans le vide. La recherche préfère donc, à accord
 * égal, le tempo le plus **lent** : c'est celui qui décrit la pulsation qu'un
 * auditeur taperait du pied, et la subdivision se charge du reste. Sans cette
 * règle, on obtient des cartes deux fois trop denses sans comprendre pourquoi.
 */
export function chercherTempoLibre(
  onsets: readonly Onset[], subdivision: number, min = 80, max = 200,
): Tempo {
  let meilleur: Tempo = { bpm: min, offset: 0, accord: 0, serrage: Infinity };

  /*
   * ─── LE PIÈGE DE LA MI-DISTANCE ───────────────────────────────────────────
   *
   * Le départage par la lenteur seule se fait avoir, et de façon spectaculaire.
   * Sur un morceau à 128 dont les attaques tombent toutes les croches, une
   * grille à **96** affiche elle aussi 100 % d'accord : les croches y tombent à
   * une subdivision et demie, et un offset de 39 ms les place à mi-chemin entre
   * deux pas — donc à 39 ms de part et d'autre, ce qui reste sous la tolérance
   * d'un tiers de subdivision. Toutes les attaques sont « sur la grille », et
   * aucune n'est sur un pas.
   *
   * L'accord ne peut pas voir cela : il compte, il ne mesure pas. Le serrage,
   * lui, le crie — 0,0378 contre 0,0055, sept fois pire. On le regarde donc
   * avant la lenteur, et l'on ne garde la préférence pour le tempo lent qu'entre
   * candidats qui tombent aussi juste l'un que l'autre. C'est ce qui distingue
   * un vrai multiple, où les deux grilles sont exactes, d'un faux ami où l'une
   * des deux vise entre les cases.
   */
  const essayer = (bpm: number) => {
    const calage = calerGrille(onsets, bpm, subdivision, 60);
    const memeAccord = Math.abs(calage.accord - meilleur.accord) <= 0.01;
    const bienMieuxCale = calage.serrage < meilleur.serrage * 0.75;
    const aussiBienCale = calage.serrage <= meilleur.serrage * 1.35;

    const mieux = calage.accord > meilleur.accord + 0.01
      || (memeAccord && bienMieuxCale)
      || (memeAccord && aussiBienCale && bpm < meilleur.bpm);

    if (mieux) meilleur = { bpm, ...calage };
  };

  for (let bpm = min; bpm <= max; bpm += 1) essayer(bpm);
  const grossier = meilleur.bpm;
  for (let bpm = grossier - 1.5; bpm <= grossier + 1.5; bpm += 0.1) {
    essayer(Math.round(bpm * 10) / 10);
  }
  return meilleur;
}

export interface ReglagesCarte {
  readonly bpm: number;
  readonly subdivision: number;
  readonly offset: number;
  /** Combien de voies se partagent l'étendue des brillances. */
  readonly nbVoies: number;
  /** À partir de combien de subdivisions de silence une note devient une tenue. */
  readonly pasTenueMin?: number;
  /** Une tenue ne dépasse jamais cette durée, en subdivisions. */
  readonly tenueMaxPas?: number;
}

/**
 * Range les attaques sur la grille et en fait des notes.
 *
 * La voie vient de la **brillance** — le centre de gravité du spectre — répartie
 * en quantiles sur l'ensemble du morceau. C'est le pendant exact de ce que font
 * les morceaux de la maison avec la hauteur des notes : une grosse caisse part
 * à gauche, une cymbale à droite, et la piste dessine la musique au lieu de
 * distribuer au hasard.
 *
 * Les quantiles, plutôt qu'une échelle linéaire en hertz, parce que la
 * brillance d'un morceau se concentre sur une plage étroite et que découper
 * cette plage en quatre laisserait deux voies vides.
 */
export function construireCarte(
  onsets: readonly Onset[], reglages: ReglagesCarte,
): NoteCarte[] {
  const { bpm, subdivision, offset, nbVoies } = reglages;
  const pasTenueMin = reglages.pasTenueMin ?? 3;
  const tenueMaxPas = reglages.tenueMaxPas ?? subdivision * 4;
  const pas = dureeSubdivision(bpm, subdivision);
  const tolerance = pas / 3;

  // Les seuils de brillance, en quantiles.
  const brillances = onsets.map((o) => o.brillance).sort((a, b) => a - b);
  const seuil = (q: number): number =>
    brillances.length === 0 ? 0 : (brillances[Math.min(brillances.length - 1,
      Math.floor(q * brillances.length))] as number);
  const bornes = Array.from({ length: nbVoies - 1 }, (_, i) => seuil((i + 1) / nbVoies));

  const voieDe = (brillance: number): number => {
    let v = 0;
    while (v < bornes.length && brillance >= (bornes[v] as number)) v += 1;
    return Math.min(v, nbVoies - 1);
  };

  // Première passe : quantifier, jeter ce qui ne tombe pas sur la grille, et
  // ne garder qu'une note par case — deux attaques dans la même double-croche
  // sont le même évènement musical entendu deux fois.
  const parPas = new Map<number, { onset: Onset; instant: number }>();
  for (const o of onsets) {
    const depuis = o.instant - offset;
    const pasExact = depuis / pas;
    const pasRond = Math.round(pasExact);
    if (pasRond < 0) continue;
    if (Math.abs(depuis - pasRond * pas) > tolerance) continue;

    const existant = parPas.get(pasRond);
    if (existant === undefined || o.force > existant.onset.force) {
      parPas.set(pasRond, { onset: o, instant: offset + pasRond * pas });
    }
  }

  const cases = [...parPas.entries()].sort((a, b) => a[0] - b[0]);

  return cases.map(([pasRond, { onset, instant }], i) => {
    const suivant = cases[i + 1]?.[0];
    const vide = suivant === undefined ? tenueMaxPas : suivant - pasRond;
    const tenue = vide >= pasTenueMin;
    // La tenue s'arrête une subdivision avant l'attaque suivante : sans cette
    // respiration, la queue et la tête d'après se touchent et l'on ne sait plus
    // s'il faut relâcher ou rester appuyé.
    const longueur = Math.min(vide - 1, tenueMaxPas);

    return {
      instant,
      pas: pasRond,
      voie: voieDe(onset.brillance),
      fin: tenue ? instant + longueur * pas : instant,
      tenue,
      force: onset.force,
    };
  });
}
