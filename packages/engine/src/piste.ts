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
 * ─── LA CARTE EST FABRIQUÉE HORS LIGNE, LA SCULPTURE SE FAIT ICI ────────────
 *
 * L'analyse d'un morceau — flux spectral, calage de grille, quantification —
 * est faite une fois par `scripts/analyser.mjs`, et son résultat est rangé dans
 * le dépôt. Ce fichier-là contient **tout** ce que le morceau offre : c'est une
 * réserve, pas une carte de jeu.
 *
 * Ce module taille la carte jouable dedans, au lancement, en fonction de la
 * difficulté. Le partage est volontaire : ce qui vient du signal est mesuré une
 * fois pour toutes et versionné ; ce qui relève du **jeu** — combien de notes,
 * où, en simple ou en double — se décide à la lecture, où l'on peut le changer
 * sans réanalyser douze morceaux.
 */

import { graineDe, poserFigures } from './figures.js';
import { dureeSubdivision, type NoteCarte } from './grille.js';
import { DIFFICULTE, NB_VOIES, type Difficulte, type NoteDeVoie } from './voies.js';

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
  /**
   * Vrai si quelqu'un a posé ces notes à la main.
   *
   * La carte est alors jouée **telle quelle** : ni sculpture, ni figures, ni
   * doubles ajoutées. C'est la seule façon qu'un éditeur ait un sens — passer
   * une carte écrite dans `repartirPiste` reviendrait à jeter le travail de
   * celui qui l'a faite pour le remplacer par une carte de machine.
   */
  readonly ecrite?: boolean;
}

/**
 * Combien de notes par seconde **en moyenne**, à chaque difficulté.
 *
 * C'est une moyenne et non un plafond, et la nuance est tout le sujet de ce
 * fichier — voir `CREUX` et `CRETE` juste en dessous.
 */
export const DENSITE_MOYENNE: Readonly<Record<Difficulte, number>> = {
  [DIFFICULTE.FACILE]: 1.8,
  [DIFFICULTE.NORMAL]: 3.2,
  [DIFFICULTE.DIFFICILE]: 4.8,
};

/**
 * De combien le morceau lui-même tire la densité vers le haut ou vers le bas.
 *
 * ─── UNE DIFFICULTÉ N'EST PAS UNE NORMALISATION ─────────────────────────────
 *
 * Viser la même densité pour tous les morceaux à difficulté égale paraît juste
 * et ne l'est pas : cela revient à effacer le morceau. On a mesuré le résultat
 * en calculant les niveaux — les douze bandes sortaient **toutes à 5 en
 * facile**, du chiptune à 100 au hardcore à 205. Le chiffre ne distinguait
 * plus rien parce que la carte non plus.
 *
 * Un jeu de rythme doit conserver le caractère du morceau. Deux mesures le
 * portent, et elles ne disent pas la même chose :
 *
 * - le **tempo**, qui décide de la vitesse des gestes ;
 * - la **densité d'attaques** du fichier, qui dit si le morceau est un mur de
 *   percussions ou une mélodie aérée.
 *
 * Les deux sont bornées : sans cela, un morceau à 205 battements couvert de
 * charleston donnerait une carte que personne ne peut jouer, y compris en
 * facile — et « facile » doit rester une promesse tenue.
 */
const TEMPO_ETALON = 150;
const DENSITE_ETALON = 5.5;

function caractereDe(piste: Piste): number {
  const brut = piste.duree > 0 ? piste.notes.length / piste.duree : 0;
  const parLeTempo = borner(piste.tempoBpm / TEMPO_ETALON, 0.8, 1.3);
  const parLaMatiere = borner(brut / DENSITE_ETALON, 0.8, 1.25);
  return parLeTempo * parLaMatiere;
}

/**
 * De combien la densité descend dans les creux et monte sur les drops.
 *
 * ─── LA PREMIÈRE VERSION ÉTAIT UN COMPRESSEUR ───────────────────────────────
 *
 * Elle plafonnait à un nombre fixe de notes par seconde, partout dans le
 * morceau. L'intention était bonne — personne ne joue à cinq frappes par
 * seconde pendant deux minutes — mais l'effet était le contraire de ce qu'un
 * jeu de rythme doit faire : la carte brute de *Zen Devils* monte à 7,8
 * attaques par seconde sur son drop, et le plafond la ramenait à 5,0. Le
 * passage le plus violent du morceau devenait le plus plat de la carte.
 *
 * Un jeu de rythme n'a pas à lisser la musique, il a à la **suivre**. On mesure
 * donc l'intensité locale et l'on en fait un plafond qui respire : rien ou
 * presque sur une intro, tout ce que le signal offre sur un drop. La moyenne
 * reste tenable, la dynamique revient.
 *
 * Les deux bornes multiplient `DENSITE_MOYENNE` : en difficile, la carte va de
 * 2,2 notes par seconde dans les passages calmes à 8,9 sur les drops.
 *
 * ─── LE RELIEF APPARTIENT AUX EXPERTS ───────────────────────────────────────
 *
 * Il monte avec la difficulté, et pas seulement parce que les rafales seraient
 * trop dures en facile. En facile, la carte doit rester la **charpente** du
 * morceau : les temps, ce que n'importe qui frapperait du pied. Un plafond qui
 * s'élève sur les drops finit par dépasser ce que les temps offrent, et se
 * remplit alors de contretemps — on mesurait un tiers de notes hors du temps.
 * Le débutant se retrouve à jouer la syncope avant d'avoir tenu la pulsation.
 */
export const CREUX: Readonly<Record<Difficulte, number>> = {
  [DIFFICULTE.FACILE]: 0.6,
  [DIFFICULTE.NORMAL]: 0.5,
  [DIFFICULTE.DIFFICILE]: 0.45,
};

export const CRETE: Readonly<Record<Difficulte, number>> = {
  [DIFFICULTE.FACILE]: 1.15,
  [DIFFICULTE.NORMAL]: 1.5,
  [DIFFICULTE.DIFFICILE]: 1.85,
};

/**
 * L'écart minimal entre deux notes d'une **même voie**, en secondes.
 *
 * Un doigt ne refrappe pas en dessous de cent millisecondes ; à 205 battements
 * par minute, deux doubles-croches consécutives sont séparées de 73. Sans cette
 * règle, monter la densité fabriquerait des rafales que la main ne peut
 * physiquement pas jouer — et qui ne se voient pas sur une moyenne, puisqu'elles
 * durent une demi-seconde.
 *
 * On ne les supprime pas : on les **étale** sur les voies voisines. C'est ce que
 * fait n'importe quel auteur de carte devant une rafale, et cela donne au
 * passage sa figure en escalier, qui est bien plus agréable à jouer qu'une
 * colonne qui martèle.
 */
export const ECART_MIN_VOIE = 0.09;

/**
 * Quelle part des notes se joue à **deux mains**, à chaque difficulté.
 *
 * Une double note n'est pas une note de plus : c'est le même instant frappé sur
 * deux voies, donc un seul geste rythmique. Elle ne rend pas le passage plus
 * rapide, elle le rend plus **lourd** — et c'est exactement ce qui manque quand
 * un drop arrive et que la carte continue à égrener des pastilles isolées.
 *
 * On les réserve donc aux frappes qui les méritent : fortes, sur un temps, et
 * dans un passage déjà intense.
 */
export const PART_DOUBLES: Readonly<Record<Difficulte, number>> = {
  [DIFFICULTE.FACILE]: 0,
  [DIFFICULTE.NORMAL]: 0.05,
  [DIFFICULTE.DIFFICILE]: 0.12,
};

/** Deux doubles ne se suivent pas de plus près que cela, en secondes. */
export const ECART_MIN_DOUBLES = 0.4;

/**
 * Ce qu'il faut de vide après une note pour qu'elle devienne une **tenue**.
 *
 * ─── DEUX SEUILS, PARCE QU'UN SEUL SE FAIT AVOIR ────────────────────────────
 *
 * Le seuil en pas suit le tempo, ce qui est juste : une tenue de cinq
 * double-croches est la même figure musicale à 100 et à 200. Mais à 205
 * battements, cinq pas ne durent que 366 millisecondes — une durée qu'on frappe,
 * qu'on ne tient pas. Le seuil en secondes rattrape cela.
 *
 * L'ancienne version n'avait que le seuil en pas, et à trois : sur *Jaycore*,
 * **65 % des notes étaient des tenues**. Un morceau de j-core à 200 où l'on
 * passe son temps le doigt posé, c'est-à-dire l'inverse du morceau.
 */
export const PAS_TENUE_CARTE = 5;
export const DUREE_TENUE_MIN = 0.3;
/** Une tenue ne dépasse jamais cette durée, en secondes. */
export const DUREE_TENUE_MAX = 3;

/**
 * Combien de temps sépare deux tenues, au minimum, en secondes.
 *
 * ─── LE TROU QUI COMPTE EST CELUI DE LA VOIE ────────────────────────────────
 *
 * La règle a d'abord regardé le vide **global** après une note. Cela tenait tant
 * que les cartes étaient clairsemées ; à six notes par seconde, il n'y a plus
 * un seul trou nulle part, et les tenues ont purement disparu — de cent
 * cinquante à *une* sur certains morceaux.
 *
 * Ce qu'il fallait regarder, c'est le vide dans **la voie** : un doigt qui tient
 * la colonne de gauche n'empêche pas les trois autres de frapper, et c'est même
 * une des figures les plus agréables du genre. Reste qu'à ce compte-là, une
 * carte dense offre une candidate presque partout — d'où cet espacement, qui
 * fait de la tenue un évènement au lieu d'un état.
 *
 * Il s'allonge avec la difficulté : immobiliser un doigt pendant que la carte
 * tape à neuf notes par seconde coûte bien plus cher qu'à deux.
 */
export const ECART_MIN_TENUES: Readonly<Record<Difficulte, number>> = {
  [DIFFICULTE.FACILE]: 1.5,
  [DIFFICULTE.NORMAL]: 2,
  [DIFFICULTE.DIFFICILE]: 2.5,
};

/** Le poids qu'on donne à la position dans la mesure, selon la difficulté. */
const POIDS_POSITION: Readonly<Record<Difficulte, readonly [number, number, number]>> = {
  // [sur le temps, sur le demi-temps, ailleurs]
  [DIFFICULTE.FACILE]: [1, 0.3, 0.1],
  [DIFFICULTE.NORMAL]: [1, 0.75, 0.35],
  [DIFFICULTE.DIFFICILE]: [1, 0.95, 0.85],
};

const borner = (x: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, x));

/** Le pas d'échantillonnage du profil d'intensité, en secondes. */
const PAS_PROFIL = 0.25;
/** La demi-largeur de la fenêtre d'intensité, en secondes. */
const DEMI_FENETRE = 1.25;

/**
 * L'intensité du morceau au fil du temps, de 0 à 1.
 *
 * On somme la force des attaques dans une fenêtre glissante de deux secondes et
 * demie — assez large pour ne pas frémir à chaque mesure, assez étroite pour
 * voir arriver un drop dans la seconde. Un drop cumule les deux effets qui nous
 * intéressent : il y a **plus** d'attaques, et elles sont **plus fortes**.
 *
 * La normalisation se fait sur le neuvième décile plutôt que sur le maximum :
 * un unique coup de cymbale au volume du mixage entier ramènerait sinon tout le
 * reste du morceau à une intensité dérisoire.
 */
function profilDIntensite(
  notes: readonly NoteCarte[], duree: number,
): (instant: number) => number {
  const cases = Math.max(1, Math.ceil(duree / PAS_PROFIL));
  const brut = new Float64Array(cases);

  for (const n of notes) {
    const debut = Math.max(0, Math.floor((n.instant - DEMI_FENETRE) / PAS_PROFIL));
    const fin = Math.min(cases - 1, Math.floor((n.instant + DEMI_FENETRE) / PAS_PROFIL));
    for (let i = debut; i <= fin; i += 1) brut[i] = (brut[i] as number) + n.force;
  }

  const tri = [...brut].sort((a, b) => a - b);
  const haut = tri[Math.floor(0.9 * (tri.length - 1))] as number;
  if (haut <= 0) return () => 0;

  return (instant: number): number => {
    const i = borner(Math.floor(instant / PAS_PROFIL), 0, cases - 1);
    return borner((brut[i] as number) / haut, 0, 1);
  };
}

/**
 * Choisit les notes, sous un plafond qui varie le long du morceau.
 *
 * La sélection est gloutonne : on parcourt les candidates par priorité
 * décroissante et l'on refuse celles qui feraient déborder leur voisinage.
 * Prendre « une sur deux » donnerait le même compte en supprimant des temps
 * forts, ce qui s'entend immédiatement.
 *
 * La priorité mêle la **force** de l'attaque et sa **position** dans la mesure.
 * Aucun des deux poids n'est jamais nul : c'est ce qui garantit qu'un morceau
 * dont pas une attaque ne tombe sur le temps aura quand même une carte en mode
 * facile — l'ancienne version filtrait sur la position seule, et rendait une
 * carte **vide** sur quatre des douze morceaux.
 */
function sculpter(
  notes: readonly NoteCarte[],
  priorite: (n: NoteCarte) => number,
  plafond: (instant: number) => number,
): NoteCarte[] {
  const gardees: NoteCarte[] = [];
  const tri = [...notes].sort((a, b) => priorite(b) - priorite(a));

  for (const n of tri) {
    const voisines = gardees.filter((g) => Math.abs(g.instant - n.instant) <= 0.5).length;
    if (voisines < plafond(n.instant)) gardees.push(n);
  }
  return gardees.sort((a, b) => a.instant - b.instant);
}

/**
 * Étale les rafales sur les voies voisines.
 *
 * On garde la voie déduite de la brillance tant qu'elle est jouable, et l'on
 * s'en écarte du minimum quand elle ne l'est pas : d'abord la voisine
 * immédiate, puis la suivante. La piste continue donc à dessiner la musique —
 * une montée reste une montée — mais elle cesse d'exiger d'un seul doigt qu'il
 * frappe trois fois en deux cents millisecondes.
 */
function ecarter(notes: readonly NoteCarte[]): NoteCarte[] {
  const dernier = new Array<number>(NB_VOIES).fill(-Infinity);

  return notes.map((n) => {
    const libre = (v: number): boolean =>
      n.instant - (dernier[v] as number) >= ECART_MIN_VOIE;

    let voie = n.voie;
    if (!libre(voie)) {
      for (let d = 1; d < NB_VOIES && !libre(voie); d += 1) {
        for (const candidate of [n.voie - d, n.voie + d]) {
          if (candidate >= 0 && candidate < NB_VOIES && libre(candidate)) {
            voie = candidate;
            break;
          }
        }
      }
    }
    dernier[voie] = n.instant;
    return voie === n.voie ? n : { ...n, voie };
  });
}

/**
 * Décide des tenues sur la carte **déjà taillée**.
 *
 * L'analyse marque les tenues sur la carte brute, où les trous sont ceux du
 * signal. Après sculpture, ce ne sont plus les mêmes trous : une note isolée au
 * milieu d'un passage qu'on vient d'éclaircir mérite d'être tenue, et elle ne
 * l'était pas. On recalcule donc, plutôt que de traîner une décision prise sur
 * une carte qui n'existe plus.
 */
function tenuesDe(
  notes: readonly NoteCarte[], pas: number, ecartMin: number,
): NoteCarte[] {
  // Le vide devant chaque note **dans sa propre voie** : c'est lui qui décide,
  // et non le vide de la carte entière.
  const videDe = notes.map((n, i) => {
    for (let j = i + 1; j < notes.length; j += 1) {
      if ((notes[j] as NoteCarte).voie === n.voie) return (notes[j] as NoteCarte).instant - n.instant;
    }
    return Infinity;
  });

  const longueurDe = (i: number): number =>
    Math.min((videDe[i] as number) - pas, DUREE_TENUE_MAX);

  // Les trous les plus longs d'abord : ce sont les fins de phrase et les
  // respirations, c'est-à-dire les endroits où une tenue dit quelque chose.
  const candidates = notes
    .map((n, i) => i)
    .filter((i) => {
      const vide = videDe[i] as number;
      return vide / pas >= PAS_TENUE_CARTE && vide >= DUREE_TENUE_MIN + pas;
    })
    .sort((a, b) => (videDe[b] as number) - (videDe[a] as number));

  const retenues = new Set<number>();
  const posees: { debut: number; fin: number }[] = [];

  for (const i of candidates) {
    const n = notes[i] as NoteCarte;
    const fin = n.instant + longueurDe(i);
    // Ni chevauchement, ni deux tenues coup sur coup : une seule à la fois, et
    // pas plus d'une toutes les `ecartMin` secondes.
    if (posees.some((p) => n.instant < p.fin + ecartMin && fin + ecartMin > p.debut)) continue;
    retenues.add(i);
    posees.push({ debut: n.instant, fin });
  }

  return notes.map((n, i) => (retenues.has(i)
    // La tenue s'arrête une subdivision avant l'attaque suivante de sa voie :
    // sans cette respiration, la queue et la tête d'après se touchent et l'on
    // ne sait plus s'il faut relâcher ou rester appuyé.
    ? { ...n, tenue: true, fin: n.instant + longueurDe(i) }
    : { ...n, tenue: false, fin: n.instant }));
}

/**
 * Ajoute les doubles notes.
 *
 * Les candidates sont les frappes fortes, posées sur un temps, dans un passage
 * intense, et qui ne sont pas des tenues — tenir deux voies à la fois immobilise
 * les deux mains, ce qui n'a de sens que si rien d'autre n'arrive.
 *
 * La jumelle part de préférence sur la voie **symétrique** : 0 avec 3, 1 avec 2.
 * Les deux mains s'écartent au lieu de se serrer, la figure se lit d'un coup
 * d'œil, et l'accent se sent physiquement — ce qui est tout l'intérêt.
 */
function doubler(
  notes: readonly NoteCarte[], intensite: (t: number) => number, part: number,
): NoteCarte[] {
  if (part <= 0 || notes.length === 0) return [...notes];

  const forces = notes.map((n) => n.force).sort((a, b) => a - b);
  const seuilForce = forces[Math.floor(0.65 * (forces.length - 1))] as number;

  const candidates = notes
    .map((n, i) => ({ n, i, note: n.force * intensite(n.instant) }))
    .filter(({ n }) => !n.tenue && n.force >= seuilForce && intensite(n.instant) >= 0.55)
    .sort((a, b) => b.note - a.note);

  const quota = Math.floor(notes.length * part);
  const ajoutees: NoteCarte[] = [];
  const instantsDoubles: number[] = [];

  for (const { n } of candidates) {
    if (ajoutees.length >= quota) break;
    if (instantsDoubles.some((t) => Math.abs(t - n.instant) < ECART_MIN_DOUBLES)) continue;

    // La voie de la jumelle : la symétrique d'abord, puis la plus éloignée qui
    // reste. Elle doit être libre au sens du doigt, comme toute autre note.
    const ordre = [NB_VOIES - 1 - n.voie, ...Array.from({ length: NB_VOIES }, (_, v) => v)]
      .filter((v) => v !== n.voie);

    // Une voie est prise si une note y tombe presque en même temps, mais aussi
    // si une **tenue** la couvre : le doigt y est déjà posé, il ne peut pas
    // frapper.
    const occupee = (v: number): boolean =>
      notes.some((a) => a.voie === v
        && (Math.abs(a.instant - n.instant) < ECART_MIN_VOIE
          || (a.tenue && a.instant <= n.instant && n.instant <= a.fin)))
      || ajoutees.some((a) => a.voie === v && Math.abs(a.instant - n.instant) < ECART_MIN_VOIE);

    const voie = ordre.find((v) => !occupee(v));
    if (voie === undefined) continue;

    ajoutees.push({ ...n, voie, tenue: false, fin: n.instant });
    instantsDoubles.push(n.instant);
  }

  return [...notes, ...ajoutees].sort((a, b) => a.instant - b.instant);
}

/**
 * Taille la carte jouable d'un morceau enregistré.
 *
 * L'ordre des passes n'est pas indifférent : on choisit *quoi* jouer avant de
 * décider *où*, on décide les tenues sur ce qui reste, et l'on double en
 * dernier — une jumelle ne doit pas participer au calcul de densité, puisqu'elle
 * ne coûte pas un geste de plus.
 */
/** Convertit des notes de carte en notes jouables, sans rien décider. */
function telQuel(notes: readonly NoteCarte[], pas: number): NoteDeVoie[] {
  return [...notes]
    .sort((a, b) => a.instant - b.instant)
    .map((n) => ({
      note: {
        pas: n.pas,
        duree: n.tenue ? Math.max(1, Math.round((n.fin - n.instant) / pas)) : 1,
        midi: 0,
      },
      voie: n.voie,
      instant: n.instant,
      fin: n.fin,
      tenue: n.tenue,
    }));
}

export function repartirPiste(piste: Piste, difficulte: Difficulte): NoteDeVoie[] {
  const pas = dureeSubdivision(piste.tempoBpm, piste.subdivision);

  // Une carte écrite est une décision, pas une réserve : on la joue telle
  // quelle. La difficulté demandée est ignorée — la carte *est* sa difficulté.
  if (piste.ecrite === true) return telQuel(piste.notes, pas);

  const intensite = profilDIntensite(piste.notes, piste.duree);
  const moyenne = DENSITE_MOYENNE[difficulte] * caractereDe(piste);
  const poids = POIDS_POSITION[difficulte];

  const creux = CREUX[difficulte];
  const crete = CRETE[difficulte];
  const plafond = (t: number): number => moyenne * (creux + (crete - creux) * intensite(t));

  const priorite = (n: NoteCarte): number => {
    const surTemps = n.pas % piste.subdivision === 0;
    const surDemi = n.pas % Math.max(1, piste.subdivision / 2) === 0;
    return n.force * (poids[surTemps ? 0 : surDemi ? 1 : 2] as number);
  };

  const choisies = sculpter(piste.notes, priorite, plafond);
  /*
   * Les figures d'abord, l'écartement ensuite.
   *
   * `poserFigures` donne à chaque rafale un dessin que la main peut reconnaître
   * — escalier, alternance, zigzag — et garantit déjà que deux notes voisines
   * ne tombent pas sur la même voie. `ecarter` ne sert donc plus que de filet,
   * pour les rares collisions entre deux rafales successives ; il ne défait
   * quasiment jamais une figure.
   */
  const dessinees = poserFigures(choisies, graineDe(piste.id), piste.subdivision * 4);
  const etalees = ecarter(dessinees);
  const tenues = tenuesDe(etalees, pas, ECART_MIN_TENUES[difficulte]);
  const finales = doubler(tenues, intensite, PART_DOUBLES[difficulte]);

  return finales.map((n) => ({
    // Pas de note de synthé derrière : sur un enregistrement, c'est le fichier
    // qui joue. Le champ reste pour que le rendu et le jugement traitent les
    // deux sortes de morceaux sans savoir laquelle ils ont sous la main.
    note: { pas: n.pas, duree: n.tenue ? Math.max(1, Math.round((n.fin - n.instant) / pas)) : 1, midi: 0 },
    voie: n.voie,
    instant: n.instant,
    fin: n.fin,
    tenue: n.tenue,
  }));
}
