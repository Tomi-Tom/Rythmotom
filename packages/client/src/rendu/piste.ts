/**
 * Le dessin de la piste : les languettes de bronze qui descendent les fils.
 *
 * ─── CE QUI EST DESSINÉ ICI, ET CE QUI NE L'EST PAS ─────────────────────────
 *
 * Seulement ce qui bouge à chaque image : les languettes, les cordes des
 * tenues, les tringles qui relient deux notes simultanées, et la marque
 * vert-de-gris qu'une note manquée laisse sur son guide. Le clocher lui-même —
 * pierre, planche de chêne, fils, traverse, clavier — est cuit une fois dans
 * `clocher/decor.ts` ; le retour d'une frappe (touche enfoncée, verdict,
 * éclats) part du gestionnaire de touche, dans `clocher/retour.ts`.
 *
 * Le canvas ne couvre que la bande des quatre couloirs : c'est la seule
 * surface que l'on efface et repeint soixante fois par seconde.
 *
 * ─── LISIBLE AVANT D'ÊTRE BEAU ──────────────────────────────────────────────
 *
 * Une languette est **claire sur bois sombre**, cerclée d'un trait noir et
 * percée du trou où passe le fil : la forme exacte du guide creusé dans la
 * traverse. L'instant juste est celui où la languette remplit son guide. Rien
 * ne change de forme ni de taille d'un palier à l'autre, et rien d'animé ne
 * passe derrière les couloirs.
 *
 * ─── AUCUN ÉTAT ICI ─────────────────────────────────────────────────────────
 *
 * On lui donne une vue, il la dessine. Le temps vient de l'horloge audio,
 * jamais d'un compteur d'images.
 */

import {
  ECART_RAFALE, NB_VOIES, avancementDe, type NoteDeVoie,
} from '@rythmotom/engine';

import { avancementDuBas, yDe, type Geometrie } from '../clocher/geometrie.js';
import { toile } from '../clocher/matieres.js';

/**
 * Où la note doit être frappée, en fraction de la hauteur de la scène de
 * référence (860 sur 1080). En portrait, la ligne descend encore un peu.
 */
export const LIGNE = 860 / 1080;

/** Ce qu'une note manquée laisse derrière elle. */
export interface Cicatrice {
  readonly voie: number;
  /** Instant audio de la manque. */
  readonly quand: number;
}

/** Les languettes et la corde, cuites à la résolution de l'écran. */
export interface Sprites {
  readonly normale: HTMLCanvasElement;
  readonly tenue: HTMLCanvasElement;
  readonly ratee: HTMLCanvasElement;
  readonly corde: HTMLCanvasElement;
  /** Pixels de sprite par unité de scène. */
  readonly resolution: number;
  /** Taille d'une languette, en unités de scène (ombre comprise). */
  readonly l: number;
  readonly h: number;
}

export interface Vue {
  readonly g: Geometrie;
  /** Le bord gauche du canvas des notes, en x de scène. */
  readonly x0: number;
  /** Secondes depuis le début du morceau ; négatif pendant le décompte. */
  readonly position: number;
  readonly anticipation: number;
  readonly notes: readonly NoteDeVoie[];
  readonly curseur: number;
  readonly jugees: ReadonlySet<number>;
  /** Les notes manquées : elles continuent leur course au lieu de s'effacer. */
  readonly ratees: ReadonlySet<number>;
  /** Les tenues qu'un doigt maintient en ce moment. */
  readonly tenues: ReadonlySet<number>;
  readonly cicatrices: readonly Cicatrice[];
  readonly sprites: Sprites;
  /** Mouvement réduit : pas de secousse. */
  readonly reduit?: boolean;
}

/** Les teintes de bronze d'une languette : ombre, corps, reflet, flanc. */
const BRONZES = {
  normale: ['#5e3e1a', '#d7a75c', '#ffe7a8', '#9b6d31'],
  tenue: ['#7a4f1d', '#f3cf86', '#fff4d4', '#c99a52'],
  ratee: ['#36453f', '#6d8f83', '#a9c7b9', '#4a5e57'],
} as const;

function languette(k: number, resolution: number, teintes: readonly string[]): HTMLCanvasElement {
  const r = k * resolution;
  const c = toile(136 * r, 52 * r);
  const x = c.getContext('2d');
  if (x === null) return c;
  x.scale(r, r);
  x.translate(6, 6);
  const [ombre, corps, reflet, flanc] = teintes as [string, string, string, string];
  x.shadowColor = 'rgba(0,0,0,.55)';
  x.shadowOffsetY = 4;
  x.shadowBlur = 5 * r;
  x.beginPath();
  x.roundRect(0, 0, 124, 40, 20);
  x.fillStyle = ombre;
  x.fill();
  x.shadowColor = 'transparent';
  const g = x.createLinearGradient(0, 0, 0, 40);
  g.addColorStop(0, reflet);
  g.addColorStop(0.35, corps);
  g.addColorStop(0.75, flanc);
  g.addColorStop(1, ombre);
  x.beginPath();
  x.roundRect(2, 2, 120, 36, 18);
  x.fillStyle = g;
  x.fill();
  x.lineWidth = 2.5;
  x.strokeStyle = '#1d1207';
  x.beginPath();
  x.roundRect(0.5, 0.5, 123, 39, 19.5);
  x.stroke();
  // Le trou où passe le fil.
  x.fillStyle = '#1a1009';
  x.beginPath();
  x.ellipse(62, 20, 5, 9, 0, 0, 7);
  x.fill();
  x.fillStyle = 'rgba(255,255,255,.35)';
  x.fillRect(14, 6, 96, 2);
  return c;
}

/** Un pas de corde de chanvre torsadée, qui se répète verticalement. */
function corde(k: number, resolution: number): HTMLCanvasElement {
  const r = k * resolution;
  const c = toile(34 * r, 32 * r);
  const x = c.getContext('2d');
  if (x === null) return c;
  x.scale(r, r);
  x.fillStyle = '#8c7346';
  x.fillRect(0, 0, 34, 32);
  for (let i = -2; i < 4; i += 1) {
    x.save();
    x.translate(0, i * 11);
    const g = x.createLinearGradient(0, 0, 0, 12);
    g.addColorStop(0, '#e2cc96');
    g.addColorStop(0.6, '#b29561');
    g.addColorStop(1, '#6e5530');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(34, 10);
    x.lineTo(34, 19);
    x.lineTo(0, 9);
    x.fill();
    x.restore();
  }
  x.fillStyle = 'rgba(0,0,0,.35)';
  x.fillRect(0, 0, 3, 32);
  x.fillRect(31, 0, 3, 32);
  return c;
}

/** Cuit les sprites pour une géométrie et une densité d'écran. */
export function creerSprites(k: number, resolution: number): Sprites {
  return {
    normale: languette(k, resolution, BRONZES.normale),
    tenue: languette(k, resolution, BRONZES.tenue),
    ratee: languette(k, resolution, BRONZES.ratee),
    corde: corde(k, resolution),
    resolution,
    l: 136 * k,
    h: 52 * k,
  };
}

/** Deux notes sont-elles le même instant ? */
const MEME_INSTANT = 0.005;

/**
 * Dessine les notes. Le contexte est déjà mis à l'échelle de la scène et
 * décalé de `x0` : on dessine en unités de scène.
 */
export function dessiner(c: CanvasRenderingContext2D, vue: Vue, largeur: number): void {
  c.clearRect(0, 0, largeur, vue.g.hauteur);
  tringles(c, vue);
  languettes(c, vue);
  cicatrices(c, vue);
}

const opaciteHaut = (vue: Vue, y: number): number =>
  Math.max(0, Math.min(1, (y - vue.g.haut) / (70 * vue.g.k)));

/**
 * La tringle de fer qui relie deux notes simultanées.
 *
 * Deux languettes reliées se lisent comme **une seule figure** : on voit
 * venir un objet large, on prépare deux doigts. Dessinée avant les têtes,
 * donc dessous : ce sont les languettes qu'on vise.
 */
function tringles(c: CanvasRenderingContext2D, vue: Vue): void {
  const { g } = vue;
  for (let i = vue.curseur; i < vue.notes.length - 1; i += 1) {
    const a = vue.notes[i] as NoteDeVoie;
    const b = vue.notes[i + 1] as NoteDeVoie;
    if (Math.abs(a.instant - b.instant) > MEME_INSTANT) continue;
    if (vue.jugees.has(i) && vue.jugees.has(i + 1)) continue;
    const av = avancementDe(a.instant, vue.position, vue.anticipation);
    if (av > 1.08) continue;
    if (av < 0) break; // triées : tout le reste est plus loin
    const y = yDe(g, av);
    const xa = (g.voies[Math.min(a.voie, b.voie)] as number) - vue.x0;
    const xb = (g.voies[Math.max(a.voie, b.voie)] as number) - vue.x0;
    // Deux fils éloignés : la tringle passe devant ceux du milieu, qui ne
    // sont pas concernés. Elle s'y fait donc mince et pâle.
    const loin = Math.abs(a.voie - b.voie) > 1;
    c.globalAlpha = opaciteHaut(vue, y) * (loin ? 0.5 : 1);
    if (loin) {
      c.fillStyle = '#1a120b';
      c.fillRect(xa, y - 2.5 * g.k, xb - xa, 5 * g.k);
      c.fillStyle = 'rgba(255,236,190,.45)';
      c.fillRect(xa, y - 1 * g.k, xb - xa, 1.5 * g.k);
      continue;
    }
    c.fillStyle = '#1a120b';
    c.fillRect(xa, y - 7 * g.k, xb - xa, 14 * g.k);
    c.fillStyle = '#6b5a48';
    c.fillRect(xa, y - 4 * g.k, xb - xa, 5 * g.k);
    c.fillStyle = 'rgba(255,236,190,.55)';
    c.fillRect(xa, y - 4 * g.k, xb - xa, 1.5 * g.k);
  }
  c.globalAlpha = 1;
}

function languettes(c: CanvasRenderingContext2D, vue: Vue): void {
  const { g, sprites: s } = vue;
  const bas = avancementDuBas(g) + 0.06;
  const motif = c.createPattern(s.corde, 'repeat-y');
  const largeurCorde = 34 * g.k;

  const visibles: number[] = [];
  for (let i = vue.curseur; i < vue.notes.length; i += 1) {
    const n = vue.notes[i] as NoteDeVoie;
    const a = avancementDe(n.instant, vue.position, vue.anticipation);
    const aFin = avancementDe(n.fin, vue.position, vue.anticipation);
    const ratee = vue.ratees.has(i);

    // Une note manquée descend jusqu'à sortir de la scène ; une tenue reste
    // tant que sa **queue** n'est pas passée.
    const sortie = ratee ? bas : 1.08;
    if (a > sortie && aFin > sortie) continue;
    if (a < 0 && aFin < 0) break; // triées : tout le reste est plus loin
    visibles.push(i);
  }

  // Du plus lointain au plus proche : quand deux languettes d'un fil se
  // touchent, celle qu'on doit frapper passe devant.
  for (let j = visibles.length - 1; j >= 0; j -= 1) une(visibles[j] as number);
  c.globalAlpha = 1;

  function une(i: number): void {
    const n = vue.notes[i] as NoteDeVoie;
    const a = avancementDe(n.instant, vue.position, vue.anticipation);
    const aFin = avancementDe(n.fin, vue.position, vue.anticipation);
    const ratee = vue.ratees.has(i);

    const enTenue = vue.tenues.has(i);
    if (vue.jugees.has(i) && !enTenue && !ratee) return;

    const cx = (g.voies[n.voie] as number) - vue.x0;
    // Tenue en cours : la tête reste collée au guide, la corde raccourcit.
    const y = enTenue ? g.ligne : yDe(g, a);
    // Une note manquée s'éteint en tombant : elle n'est plus une cible.
    const reste = ratee ? Math.max(0, 1 - Math.max(0, a - 1) / 0.35) : 1;
    const alpha = opaciteHaut(vue, Math.max(y, yDe(g, Math.max(0, aFin)))) * reste;
    if (alpha <= 0) return;

    // ─── La corde d'une tenue ─────────────────────────────────────────────
    if (n.tenue && motif !== null) {
      const yFin = Math.max(g.haut, yDe(g, aFin));
      const yTete = Math.min(y, enTenue ? g.ligne : y);
      if (yTete - yFin > 0) {
        c.save();
        c.globalAlpha = (ratee ? 0.45 : 1) * Math.max(0.25, alpha);
        // La corde défile avec la note : le motif est accroché à la tête.
        const decalage = yTete % (32 * g.k);
        motif.setTransform(new DOMMatrix().translateSelf(cx - largeurCorde / 2, decalage).scaleSelf(1 / s.resolution, 1 / s.resolution));
        c.fillStyle = motif;
        c.fillRect(cx - largeurCorde / 2, yFin, largeurCorde, yTete - yFin);
        if (ratee) {
          c.fillStyle = 'rgba(40,70,62,.55)';
          c.fillRect(cx - largeurCorde / 2, yFin, largeurCorde, yTete - yFin);
        }
        // Le nœud de bronze qui ferme la tenue.
        if (yDe(g, aFin) > g.haut) {
          c.fillStyle = ratee ? '#4a5e57' : '#b98a44';
          c.beginPath();
          c.arc(cx, yFin, 15 * g.k, 0, 7);
          c.fill();
          c.strokeStyle = '#1d1207';
          c.lineWidth = 2.5 * g.k;
          c.stroke();
        }
        c.restore();
      }
    }

    if (vue.jugees.has(i) && !ratee && !enTenue) return;
    if (y < g.haut - 30) return;

    // La dernière note d'une rafale tremble : la seule secousse du jeu.
    let dx = 0;
    let dy = 0;
    if (!ratee && !enTenue && !vue.reduit) {
      const precedente = vue.notes[i - 1];
      const suivante = vue.notes[i + 1];
      if (precedente !== undefined && n.instant - precedente.instant <= ECART_RAFALE
        && (suivante === undefined || suivante.instant - n.instant > ECART_RAFALE)) {
        [dx, dy] = secousseDe(vue.position);
      }
    }
    c.globalAlpha = alpha;
    const sprite = ratee ? s.ratee : enTenue ? s.tenue : s.normale;
    c.drawImage(sprite, cx - s.l / 2 + dx, y - s.h / 2 + dy, s.l, s.h);
  }
}

/**
 * Une note manquée laisse son guide cerclé de vert-de-gris deux secondes.
 *
 * La trace dit **où** l'on a manqué : une rafale ratée laisse trois marques
 * côte à côte, qui se lisent d'un coup d'œil.
 */
function cicatrices(c: CanvasRenderingContext2D, vue: Vue): void {
  const { g } = vue;
  for (const cic of vue.cicatrices) {
    const alpha = cicatriseA(cic.quand, vue.position);
    if (alpha <= 0) continue;
    const x = (g.voies[cic.voie] as number) - vue.x0;
    c.beginPath();
    c.roundRect(x - 70 * g.k, g.ligne - 28 * g.k, 140 * g.k, 56 * g.k, 28 * g.k);
    c.strokeStyle = `rgba(156, 201, 182, ${alpha * 0.8})`;
    c.lineWidth = 3 * g.k;
    c.stroke();
  }
}

/** Le nombre de voies, réexporté pour qui dessine à côté. */
export const VOIES = NB_VOIES;

/** Décompose un `#rrggbb` en trois octets. */
function octets(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** `#rrggbb` vers teinte, saturation, luminosité — en degrés et en fractions. */
function versHsl(hex: string): [number, number, number] {
  const [r, v, b] = octets(hex).map((c) => c / 255) as [number, number, number];
  const max = Math.max(r, v, b);
  const min = Math.min(r, v, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = ((v - b) / d + (v < b ? 6 : 0)) * 60;
  else if (max === v) h = ((b - r) / d + 2) * 60;
  else h = ((r - v) / d + 4) * 60;
  return [h, s, l];
}

/**
 * La teinte d'une voie.
 *
 * ─── QUATRE COULEURS, PAS QUATRE NUANCES ────────────────────────────────────
 *
 * Le premier jet éclaircissait simplement la couleur du morceau du grave vers
 * l'aigu. Résultat : quatre roses très proches, et l'œil ne distinguait les
 * voies que par leur position — ce qui ne suffit pas à trois notes par seconde,
 * quand on regarde la ligne de frappe et non les colonnes.
 *
 * Les jeux du genre donnent une **couleur franche par voie**, et c'est ce qu'on
 * fait ici : la teinte tourne de ±26° autour de celle du morceau. C'est assez
 * pour séparer quatre disques du coin de l'œil, et assez peu pour que la
 * couleur de la cartouche reste reconnaissable — un morceau rose reste rose,
 * ses voies vont du magenta à l'orangé.
 *
 * La luminosité continue de monter vers l'aigu : deux repères valent mieux
 * qu'un, et celui-là marche encore en vision périphérique.
 */
export function couleurVoie(base: string, voie: number, alpha = 1): string {
  const [h, s, l] = versHsl(base);
  // `NB_VOIES` vaut 4 : la division est toujours sûre, mais on garde la forme
  // explicite pour que le jour où il en vaudrait 1, rien ne divise par zéro.
  const part = voie / Math.max(1, NB_VOIES - 1);
  const teinte = (((h + (part - 0.5) * 52) % 360) + 360) % 360;
  /*
   * L'écart de clarté doit **dominer** la rotation de teinte.
   *
   * Avec un écart trop faible, la voie aiguë d'un cyan finissait perçue plus
   * sombre que la grave : la teinte tournait vers le violet, et le violet paraît
   * plus sombre que le vert à luminosité égale. On creuse donc l'échelle, pour
   * que les deux repères aillent dans le même sens au lieu de se combattre.
   */
  const clarte = Math.min(0.82, l * (0.6 + part * 0.78));
  const saturation = Math.min(1, s * 1.05);

  // HSL vers RVB, écrit à la main : `hsl()` en CSS ne permet pas de composer
  // avec une opacité variable aussi simplement, et le canvas veut du `rgba`.
  const c = (1 - Math.abs(2 * clarte - 1)) * saturation;
  const x = c * (1 - Math.abs(((teinte / 60) % 2) - 1));
  const m = clarte - c / 2;
  const secteur = Math.floor(teinte / 60) % 6;
  const table: readonly (readonly [number, number, number])[] = [
    [c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x],
  ];
  const [r, v, b] = table[secteur] as readonly [number, number, number];
  const o = (n: number) => Math.round((n + m) * 255);
  return `rgba(${o(r)}, ${o(v)}, ${o(b)}, ${alpha})`;
}


/** Combien de temps une cicatrice reste lisible, en secondes. */
const DUREE_CICATRICE = 2;

/** L'opacité d'une cicatrice, de 1 juste après la manque à 0 après deux secondes. */
export const cicatriseA = (depuis: number, maintenant: number): number => {
  const age = maintenant - depuis;
  if (age < 0 || age > DUREE_CICATRICE) return 0;
  return 1 - age / DUREE_CICATRICE;
};

/** Le temps que l'onde met à se relever après une note manquée. */
const DUREE_AFFAISSEMENT = 0.33;

/**
 * L'amplitude de l'onde : pleine, ou couchée un tiers de seconde après une
 * manque.
 *
 * C'est le même argument que le silence d'une note ratée, porté à l'œil : on
 * n'a pas besoin d'un compteur pour savoir qu'on vient de manquer, la ligne
 * s'est aplatie.
 */
export const affaissementDe = (
  derniereManque: number | null, position = 0,
): number => {
  if (derniereManque === null) return 1;
  const age = position - derniereManque;
  if (age < 0 || age > DUREE_AFFAISSEMENT) return 1;
  return 0.15 + 0.85 * (age / DUREE_AFFAISSEMENT);
};


/** Combien de temps dans une mesure. Quatre, comme partout dans ce jeu. */
const TEMPS_PAR_MESURE = 4;

/**
 * Le souffle de la ligne de frappe : un gonflement par temps, doublé sur le
 * premier temps de la mesure.
 *
 * `pulsation` vient de `position % parMesure / parMesure` : 0 au premier
 * temps, remonte vers 1 juste avant la mesure suivante. Le cube fait culminer
 * l'effet exactement sur le temps et l'éteint vite après — on sent la mesure
 * sans que rien ne clignote en continu.
 *
 * L'effet précédent n'avait qu'un creux de 0,55 et ne battait qu'une fois par
 * mesure : le rapport le disait « quasiment invisible », et il avait raison.
 * Le repos descend à 0,3, et le premier temps prend un quart de plus que les
 * autres — c'est ce qui donne l'appui de mesure.
 */
export const intensiteRespirationDe = (
  pulsation: number, temps = TEMPS_PAR_MESURE,
): number => {
  const dansLeTemps = (pulsation * temps) % 1;
  const battement = (1 - dansLeTemps) ** 3;
  // Le renfort ne vit que sur le premier temps, et s'éteint avec lui.
  const appui = pulsation < 1 / temps ? (1 - pulsation * temps) ** 3 : 0;
  return 0.3 + 0.45 * battement + 0.25 * appui;
};


/**
 * Le tremblement de la dernière note d'une rafale — deux pixels au plus, et
 * seulement là.
 *
 * « Une secousse qui sert partout ne sert nulle part » : c'est la réserve du
 * jeu, gardée pour le seul instant où elle veut dire quelque chose — la note
 * qui referme une suite rapide. Déterministe, dérivée de l'horloge audio :
 * deux exécutions du même morceau tremblent pareil.
 */
export const secousseDe = (graine: number): [number, number] => [
  (Math.sin(graine * 91.7) % 1) * 2,
  (Math.sin(graine * 47.3) % 1) * 2,
];

