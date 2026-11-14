/**
 * La géométrie du clocher : où tombe chaque chose, en unités de scène.
 *
 * ─── UNE SCÈNE DE 1920 × 1080, MISE À L'ÉCHELLE ─────────────────────────────
 *
 * Le jeu se pense d'abord sur un écran de PC en 16:9. Tout ce qui compose la
 * cabine du carillonneur — les cloches, les fils, la traverse de chêne, le
 * clavier — est donc placé en pixels d'une scène de 1920 × 1080, et la scène
 * entière est réduite ou agrandie d'un seul `transform: scale()`. Une fenêtre
 * de 1280 × 720 voit exactement la même image que 1920 × 1080, aux deux tiers.
 *
 * Quand la fenêtre n'est pas en 16:9, on ne met pas de bandes noires : la
 * scène s'élargit (ou s'allonge) et le cadre de 1920 × 1080 reste centré
 * dedans. La pierre et le décor couvrent le surplus, rien d'utile n'y va.
 *
 * ─── LE TÉLÉPHONE TENU DROIT ────────────────────────────────────────────────
 *
 * En portrait, la même logique prend une scène de 1080 de large, aussi haute
 * qu'il le faut. Les quatre couloirs occupent alors toute la largeur — c'est
 * la règle du pouce, chaque colonne entière répond au doigt — et ce qui était
 * de part et d'autre (série, horloge, score) monte en tête.
 *
 * ─── LES CLOCHES SONT TOUJOURS AU MÊME ENDROIT ──────────────────────────────
 *
 * De l'accueil au jeu et du jeu au résultat, les quatre cloches ne bougent
 * pas : l'accueil les pend au-dessus des quatre couloirs à venir. On passe
 * d'un écran à l'autre sans que l'œil ait à les retrouver.
 *
 * Pur : des dimensions en entrée, des nombres en sortie. Testé sans DOM.
 */

export type Mode = 'paysage' | 'portrait';

export interface Boite {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
}

export interface Geometrie {
  readonly mode: Mode;
  /** Taille de la scène, en unités de scène. */
  readonly largeur: number;
  readonly hauteur: number;
  /** Pixels d'écran par unité de scène. */
  readonly echelle: number;
  /** Où commence le cadre utile (1920 × 1080 en paysage) dans la scène. */
  readonly ox: number;
  readonly oy: number;
  /** Centres des quatre couloirs, en x de scène. */
  readonly voies: readonly number[];
  readonly largeurVoie: number;
  /** La planche de chêne qui porte les fils. */
  readonly planche: Boite;
  /** Là où les languettes sortent de sous les cloches. */
  readonly haut: number;
  /** La ligne de frappe : le milieu des guides de bronze. */
  readonly ligne: number;
  /** Les cloches : coin haut gauche et largeur. La plus grosse est la plus grave. */
  readonly cloches: readonly { readonly x: number; readonly y: number; readonly l: number }[];
  /** La traverse de chêne où sont creusés les guides. */
  readonly traverse: Boite;
  /** Le cadre du clavier et ses touches rondes. */
  readonly clavier: Boite;
  readonly touche: { readonly y: number; readonly taille: number };
  /** Rapport de taille des languettes à celle du maquettage (couloir de 164). */
  readonly k: number;
  /** La série, à gauche des couloirs (ou en tête en portrait). */
  readonly serie: Boite;
  /** L'horloge, le titre et le score. */
  readonly droite: Boite;
  /** L'ouverture des abat-sons, d'où vient la lumière. `null` en portrait. */
  readonly ouverture: Boite | null;
}

/** La référence : le cadre utile en paysage. */
export const LARGEUR_REF = 1920;
export const HAUTEUR_REF = 1080;
/** La largeur de la scène en portrait. */
export const LARGEUR_PORTRAIT = 1080;

/** Les tailles des cloches, de la grave (couloir D) à l'aiguë (couloir K). */
export const TAILLES_CLOCHES = [196, 176, 158, 142] as const;

/** En dessous de ce rapport largeur / hauteur, on tient le téléphone droit. */
export const SEUIL_PORTRAIT = 1;

export function modeDe(l: number, h: number): Mode {
  return h > 0 && l / h < SEUIL_PORTRAIT ? 'portrait' : 'paysage';
}

/** La hauteur d'une cloche dessinée, pour sa largeur (le dessin fait 200 × 222). */
export const hauteurCloche = (l: number): number => (l * 222) / 200;

export function geometrie(l: number, h: number): Geometrie {
  const L = Math.max(1, l);
  const H = Math.max(1, h);
  return modeDe(L, H) === 'portrait' ? portrait(L, H) : paysage(L, H);
}

function paysage(L: number, H: number): Geometrie {
  const echelle = Math.min(L / LARGEUR_REF, H / HAUTEUR_REF);
  const largeur = L / echelle;
  const hauteur = H / echelle;
  const ox = (largeur - LARGEUR_REF) / 2;
  const oy = (hauteur - HAUTEUR_REF) / 2;
  const voies = [714, 878, 1042, 1206].map((x) => x + ox);
  const ligne = 860 + oy;
  return {
    mode: 'paysage',
    largeur, hauteur, echelle, ox, oy,
    voies,
    largeurVoie: 164,
    planche: { x: 618 + ox, y: 0, l: 684, h: hauteur },
    haut: 196 + oy,
    ligne,
    cloches: TAILLES_CLOCHES.map((t, i) => ({
      x: (voies[i] as number) - t / 2,
      y: 8 + (196 - t) * 0.15 + oy,
      l: t,
    })),
    traverse: { x: 606 + ox, y: ligne - 32, l: 708, h: 64 },
    clavier: { x: 560 + ox, y: ligne + 40, l: 800, h: hauteur - (ligne + 40) },
    touche: { y: ligne + 70, taille: 118 },
    k: 1,
    serie: { x: 250 + ox, y: 430 + oy, l: 340, h: 260 },
    droite: { x: 1400 + ox, y: 60 + oy, l: 420, h: 520 },
    ouverture: { x: 40 + ox, y: 90 + oy, l: 240, h: 420 },
  };
}

function portrait(L: number, H: number): Geometrie {
  const echelle = L / LARGEUR_PORTRAIT;
  const largeur = LARGEUR_PORTRAIT;
  const hauteur = H / echelle;
  const largeurVoie = 240;
  const x0 = (largeur - largeurVoie * 4) / 2;
  const voies = [0, 1, 2, 3].map((i) => x0 + largeurVoie * (i + 0.5));
  const k = largeurVoie / 164;
  const tete = 230; // la bande du haut : série, horloge, score
  const taillesCloches = TAILLES_CLOCHES.map((t) => t * 1.15);
  const basCloches = tete + hauteurCloche(taillesCloches[0] as number) * 0.93;
  const touche = 168;
  const yTouche = hauteur - touche - 70;
  const ligne = yTouche - 120;
  return {
    mode: 'portrait',
    largeur, hauteur, echelle, ox: 0, oy: 0,
    voies,
    largeurVoie,
    planche: { x: x0 - 16, y: 0, l: largeurVoie * 4 + 32, h: hauteur },
    haut: basCloches - 10,
    ligne,
    cloches: taillesCloches.map((t, i) => ({
      x: (voies[i] as number) - t / 2,
      y: tete + ((taillesCloches[0] as number) - t) * 0.15,
      l: t,
    })),
    traverse: { x: x0 - 22, y: ligne - 40, l: largeurVoie * 4 + 44, h: 80 },
    clavier: { x: 0, y: ligne + 50, l: largeur, h: hauteur - (ligne + 50) },
    touche: { y: yTouche, taille: touche },
    k,
    serie: { x: 30, y: 24, l: 420, h: 190 },
    // À droite, on laisse la place du bouton de son du cadre commun.
    droite: { x: 440, y: 24, l: 480, h: 190 },
    ouverture: null,
  };
}

/**
 * Où se trouve une note, en y de scène, pour un avancement donné.
 *
 * L'avancement vient du moteur (`avancementDe`) : 0 quand la note apparaît,
 * 1 sur la ligne de frappe. Elle sort de sous sa cloche et descend le fil.
 */
export const yDe = (g: Geometrie, avancement: number): number =>
  g.haut + avancement * (g.ligne - g.haut);

/** L'avancement au bas de la scène : une note manquée va jusque-là. */
export const avancementDuBas = (g: Geometrie): number =>
  (g.hauteur - g.haut) / (g.ligne - g.haut);
