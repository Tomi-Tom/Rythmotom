/**
 * Le dessin de la grille d'édition.
 *
 * ─── LA MÊME PISTE QUE LE JEU, MAIS ON VOIT LA GRILLE ───────────────────────
 *
 * Quatre colonnes, le temps qui descend, des disques cerclés de blanc : tout ce
 * que le joueur connaît déjà. On y ajoute la seule chose que le jeu cache — les
 * **subdivisions**, marquées différemment selon qu'elles tombent sur une mesure,
 * un temps ou entre les deux. Sans elles, on ne peut pas viser une case ; avec
 * elles, on lit la structure du morceau à l'œil.
 *
 * ─── LE CURSEUR EST BAS, PAS AU MILIEU ──────────────────────────────────────
 *
 * À 70 % de la hauteur : on voit venir une trentaine de pas et l'on garde une
 * dizaine de pas derrière soi. Un curseur centré paraît plus logique et se joue
 * moins bien — on écrit en écoutant, donc en regardant ce qui arrive.
 */

import { NB_VOIES } from '@rythmotom/engine';

import {
  instantDu, noteA, pasDe, type Chantier,
} from '../lib/edition.js';
import { couleurVoie } from './piste.js';

/** Où se tient le curseur de lecture, en fraction de la hauteur. */
export const LIGNE_EDITEUR = 0.7;

export interface VueEditeur {
  readonly largeur: number;
  readonly hauteur: number;
  readonly couleur: string;
  /** Position de lecture, en secondes depuis le début du fichier. */
  readonly position: number;
  /** Pixels par seconde : le zoom temporel. */
  readonly echelle: number;
  readonly chantier: Chantier;
  /** La case sous le doigt, s'il y en a une. */
  readonly survol: { readonly pas: number; readonly voie: number } | null;
}

/**
 * Le rayon d'une note, en pixels.
 *
 * Il dépend du **zoom**, et pas seulement de la largeur des colonnes. À 205
 * battements, un pas ne fait que treize pixels au zoom moyen : des disques de
 * vingt-deux pixels de rayon se recouvraient sur quatre rangs, et l'on ne
 * distinguait plus ni les notes ni la grille sous elles. Une note ne doit jamais
 * dépasser la moitié de l'écart qui la sépare de sa voisine.
 */
export function rayonDe(vue: VueEditeur, largeurVoie: number): number {
  const pasEnPixels = pasDe(vue.chantier) * vue.echelle;
  return Math.max(3, Math.min(largeurVoie * 0.28, 22, pasEnPixels * 0.46));
}

/** L'ordonnée d'un instant, en pixels. */
export const yDe = (vue: VueEditeur, instant: number): number =>
  vue.hauteur * LIGNE_EDITEUR - (instant - vue.position) * vue.echelle;

/** L'ordonnée d'un pas de la grille. */
export const yDuPas = (vue: VueEditeur, pas: number): number =>
  yDe(vue, instantDu(vue.chantier, pas));

/**
 * La case sous un point de l'écran.
 *
 * Rend `null` au-dessus du premier pas : cliquer dans le vide ne doit pas poser
 * une note à un pas négatif, qui serait invisible et injouable.
 */
export function caseSous(
  vue: VueEditeur, x: number, y: number,
): { pas: number; voie: number } | null {
  const voie = Math.floor((x / vue.largeur) * NB_VOIES);
  if (voie < 0 || voie >= NB_VOIES) return null;

  const instant = vue.position + (vue.hauteur * LIGNE_EDITEUR - y) / vue.echelle;
  const pas = Math.round((instant - vue.chantier.offset) / pasDe(vue.chantier));
  if (pas < 0) return null;
  return { pas, voie };
}

export function dessinerEditeur(c: CanvasRenderingContext2D, vue: VueEditeur): void {
  const { largeur: L, hauteur: H } = vue;
  const largeurVoie = L / NB_VOIES;
  const yLigne = H * LIGNE_EDITEUR;

  c.clearRect(0, 0, L, H);
  c.fillStyle = '#07040f';
  c.fillRect(0, 0, L, H);

  grille(c, vue, largeurVoie);
  colonnes(c, vue, largeurVoie, H);
  curseur(c, vue, L, yLigne);
  notes(c, vue, largeurVoie);
  survol(c, vue, largeurVoie);
}

/**
 * Les subdivisions, du plus fort au plus discret.
 *
 * Trois niveaux : la mesure porte son numéro, le temps est net, la subdivision
 * n'est qu'un soupçon. C'est la hiérarchie d'une portée, et elle permet de
 * compter sans compter.
 */
function grille(c: CanvasRenderingContext2D, vue: VueEditeur, largeurVoie: number): void {
  const { chantier } = vue;
  const pas = pasDe(chantier);
  const parMesure = chantier.subdivision * 4;

  // Seulement ce qui est à l'écran : une carte de cent secondes à 205 compte
  // treize mille pas, et les dessiner tous à chaque image serait absurde.
  const haut = vue.position + (vue.hauteur * LIGNE_EDITEUR) / vue.echelle;
  const bas = vue.position - (vue.hauteur * (1 - LIGNE_EDITEUR)) / vue.echelle;
  const premier = Math.max(0, Math.floor((bas - chantier.offset) / pas));
  const dernier = Math.ceil((haut - chantier.offset) / pas);

  // Sous une certaine finesse, les subdivisions se touchent et forment un aplat
  // gris : on ne montre alors plus que les temps.
  const serre = pas * vue.echelle < 6;

  c.font = '10px ui-monospace, monospace';
  c.textBaseline = 'middle';

  for (let p = premier; p <= dernier; p += 1) {
    const surMesure = p % parMesure === 0;
    const surTemps = p % chantier.subdivision === 0;
    if (serre && !surTemps) continue;

    const y = yDuPas(vue, p);
    c.fillStyle = surMesure
      ? 'rgba(253, 247, 255, 0.28)'
      : surTemps ? 'rgba(253, 247, 255, 0.14)' : 'rgba(253, 247, 255, 0.05)';
    c.fillRect(0, y, vue.largeur, surMesure ? 1.5 : 1);

    if (surMesure) {
      c.fillStyle = 'rgba(253, 247, 255, 0.4)';
      c.fillText(String(p / parMesure + 1), 4, y - 8);
    }
  }
  void largeurVoie;
}

function colonnes(
  c: CanvasRenderingContext2D, vue: VueEditeur, largeurVoie: number, H: number,
): void {
  for (let voie = 1; voie < NB_VOIES; voie += 1) {
    c.fillStyle = 'rgba(253, 247, 255, 0.12)';
    c.fillRect(voie * largeurVoie - 0.5, 0, 1, H);
  }
}

function curseur(
  c: CanvasRenderingContext2D, vue: VueEditeur, L: number, y: number,
): void {
  c.fillStyle = couleurVoie(vue.couleur, 2, 0.9);
  c.fillRect(0, y - 1, L, 2);
  // Deux ergots aux extrémités : sur une grille saturée de traits horizontaux,
  // un trait de plus ne se distingue pas.
  c.fillRect(0, y - 6, 6, 12);
  c.fillRect(L - 6, y - 6, 6, 12);
}

function notes(c: CanvasRenderingContext2D, vue: VueEditeur, largeurVoie: number): void {
  const rayon = rayonDe(vue, largeurVoie);

  for (const n of vue.chantier.notes) {
    const y = yDuPas(vue, n.pas);
    const yFin = yDuPas(vue, n.pas + n.longueur);
    if (y < -60 && yFin < -60) continue;
    if (y > vue.hauteur + 60 && yFin > vue.hauteur + 60) continue;

    const x = (n.voie + 0.5) * largeurVoie;

    if (n.longueur > 0) {
      const largeur = rayon * 1.05;
      c.beginPath();
      c.roundRect(x - largeur / 2, yFin, largeur, Math.max(0, y - yFin), largeur / 2);
      c.fillStyle = couleurVoie(vue.couleur, n.voie, 0.5);
      c.fill();
    }

    c.beginPath();
    c.arc(x, y, rayon, 0, Math.PI * 2);
    c.fillStyle = couleurVoie(vue.couleur, n.voie, 1);
    c.fill();
    // Le cerclage s'amincit avec la note : à trois pixels de rayon, un contour
    // de deux pixels mange le disque entier.
    c.lineWidth = Math.max(1, Math.min(2, rayon / 8));
    c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    c.stroke();
  }
}

/** La case visée, en creux : on voit où la note tomberait avant de la poser. */
function survol(c: CanvasRenderingContext2D, vue: VueEditeur, largeurVoie: number): void {
  if (vue.survol === null) return;
  const { pas, voie } = vue.survol;
  const rayon = Math.max(8, rayonDe(vue, largeurVoie));
  const x = (voie + 0.5) * largeurVoie;
  const y = yDuPas(vue, pas);
  const occupee = noteA(vue.chantier, pas, voie) !== undefined;

  c.beginPath();
  c.arc(x, y, rayon * 1.25, 0, Math.PI * 2);
  c.lineWidth = 2;
  c.setLineDash([4, 4]);
  c.strokeStyle = occupee ? 'rgba(255, 78, 122, 0.9)' : 'rgba(255, 255, 255, 0.6)';
  c.stroke();
  c.setLineDash([]);
}
