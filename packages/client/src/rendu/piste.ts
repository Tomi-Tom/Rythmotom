/**
 * Le dessin de la piste.
 *
 * ─── LE FOND EST LA SORTIE DU SYNTHÉTISEUR ──────────────────────────────────
 *
 * Derrière les notes, l'onde réellement produite, lue sur l'`AnalyserNode`.
 * Cela ne coûte rien — le nœud existe déjà — et cela dit exactement ce que le
 * jeu raconte : quand vous jouez, l'onde est pleine ; quand vous ratez, il ne
 * reste que la basse et elle s'affaisse. La mélodie devient une chose qu'on
 * voit, et l'on comprend son erreur sans lire un compteur.
 *
 * ─── AUCUN ÉTAT ICI ─────────────────────────────────────────────────────────
 *
 * Ce fichier ne retient rien d'une image à l'autre : on lui donne une vue, il
 * la dessine. Le temps vient de l'horloge audio, jamais d'un compteur d'images —
 * dessiner à partir d'une position accumulée image par image ferait dériver
 * l'affichage par rapport au son, lentement, donc de façon invisible jusqu'à ce
 * qu'on ne comprenne plus pourquoi les notes tombent à côté.
 */

import { NB_VOIES, avancementDe, visible, type NoteDeVoie } from '@rythmotom/engine';

/** Où la note doit être frappée, en fraction de la hauteur. */
export const LIGNE = 0.82;

/** Un éclat laissé par une frappe, qui s'efface. */
export interface Eclat {
  readonly voie: number;
  /** Instant audio de la frappe. */
  readonly quand: number;
  /** 1 = parfait, 0 = manqué. Décide de la couleur et de la taille. */
  readonly qualite: number;
}

export interface Vue {
  readonly largeur: number;
  readonly hauteur: number;
  readonly couleur: string;
  /** Secondes depuis le début du morceau ; négatif pendant le décompte. */
  readonly position: number;
  readonly anticipation: number;
  readonly notes: readonly NoteDeVoie[];
  readonly curseur: number;
  readonly jugees: ReadonlySet<number>;
  /** Les tenues qu'un doigt maintient en ce moment. */
  readonly tenues: ReadonlySet<number>;
  readonly onde: Uint8Array<ArrayBuffer> | null;
  readonly eclats: readonly Eclat[];
  readonly enfoncees: readonly boolean[];
  /** Position dans la mesure, de 0 à 1 : fait respirer la ligne de frappe. */
  readonly pulsation: number;
}

/** Décompose un `#rrggbb` en trois octets. */
function octets(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * La teinte d'une voie.
 *
 * Les quatre voies vont du froid au chaud sur la couleur du morceau : la voie
 * grave est la plus sombre, l'aiguë la plus claire. C'est redondant avec la
 * position — et c'est voulu : à quatre colonnes serrées sur un téléphone, la
 * position seule se lit mal du coin de l'œil.
 */
export function couleurVoie(base: string, voie: number, alpha = 1): string {
  const [r, v, b] = octets(base);
  const k = 0.62 + (voie / (NB_VOIES - 1)) * 0.55;
  const borne = (x: number) => Math.max(0, Math.min(255, Math.round(x * k)));
  return `rgba(${borne(r)}, ${borne(v)}, ${borne(b)}, ${alpha})`;
}

export function dessiner(c: CanvasRenderingContext2D, vue: Vue): void {
  const { largeur: L, hauteur: H } = vue;
  const largeurVoie = L / NB_VOIES;
  const yLigne = H * LIGNE;

  c.clearRect(0, 0, L, H);

  fondEtOnde(c, vue, yLigne);
  colonnes(c, vue, largeurVoie, H);
  ligneDeFrappe(c, vue, L, yLigne);
  notes(c, vue, largeurVoie, H, yLigne);
  eclats(c, vue, largeurVoie, yLigne);
}

function fondEtOnde(c: CanvasRenderingContext2D, vue: Vue, yLigne: number): void {
  const { largeur: L, hauteur: H, onde } = vue;

  const ciel = c.createLinearGradient(0, 0, 0, H);
  ciel.addColorStop(0, '#05060d');
  ciel.addColorStop(0.75, '#0a0d1a');
  ciel.addColorStop(1, '#05060d');
  c.fillStyle = ciel;
  c.fillRect(0, 0, L, H);

  if (onde === null || onde.length === 0) return;

  // L'onde vit au-dessus de la ligne de frappe et sous les notes : elle
  // accompagne le regard sans jamais lui disputer la cible.
  const milieu = yLigne * 0.55;
  const amplitude = Math.min(H * 0.16, 120);
  c.beginPath();
  for (let i = 0; i < onde.length; i += 1) {
    const x = (i / (onde.length - 1)) * L;
    const y = milieu + (((onde[i] as number) - 128) / 128) * amplitude;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.strokeStyle = couleurVoie(vue.couleur, 2, 0.3);
  c.lineWidth = 2;
  c.stroke();
}

function colonnes(c: CanvasRenderingContext2D, vue: Vue, largeurVoie: number, H: number): void {
  for (let voie = 0; voie < NB_VOIES; voie += 1) {
    const x = voie * largeurVoie;
    if (vue.enfoncees[voie] === true) {
      const halo = c.createLinearGradient(0, H * 0.4, 0, H);
      halo.addColorStop(0, couleurVoie(vue.couleur, voie, 0));
      halo.addColorStop(1, couleurVoie(vue.couleur, voie, 0.22));
      c.fillStyle = halo;
      c.fillRect(x, H * 0.4, largeurVoie, H * 0.6);
    }
    if (voie > 0) {
      c.fillStyle = 'rgba(255, 255, 255, 0.06)';
      c.fillRect(x - 0.5, 0, 1, H);
    }
  }
}

function ligneDeFrappe(c: CanvasRenderingContext2D, vue: Vue, L: number, y: number): void {
  // Elle respire au tempo : c'est le métronome visible, et il permet de se
  // remettre en place après un trou sans attendre la note suivante.
  const souffle = 0.55 + 0.45 * (1 - vue.pulsation) ** 3;
  c.fillStyle = `rgba(255, 255, 255, ${0.16 + souffle * 0.2})`;
  c.fillRect(0, y - 1.5, L, 3);

  const lueur = c.createLinearGradient(0, y - 26, 0, y);
  lueur.addColorStop(0, couleurVoie(vue.couleur, 2, 0));
  lueur.addColorStop(1, couleurVoie(vue.couleur, 2, 0.16 * souffle));
  c.fillStyle = lueur;
  c.fillRect(0, y - 26, L, 26);
}

function notes(
  c: CanvasRenderingContext2D, vue: Vue, largeurVoie: number, H: number, yLigne: number,
): void {
  const rayon = Math.min(largeurVoie * 0.32, 26);

  for (let i = vue.curseur; i < vue.notes.length; i += 1) {
    const n = vue.notes[i] as NoteDeVoie;
    const a = avancementDe(n.instant, vue.position, vue.anticipation);
    const aFin = avancementDe(n.fin, vue.position, vue.anticipation);
    // Une tenue reste à l'écran tant que sa **queue** n'est pas passée : la
    // juger sur sa tête la ferait disparaître pendant qu'on la tient encore.
    if (aFin > 1.08 && a > 1.08) continue;
    if (!visible(a) && !visible(aFin)) break; // triées : tout le reste est plus loin

    const enTenue = vue.tenues.has(i);
    if (vue.jugees.has(i) && !enTenue) continue;

    const x = (n.voie + 0.5) * largeurVoie;
    const y = a * yLigne;
    // Les notes lointaines s'effacent : sans cela, le haut de la piste devient
    // un mur de pastilles où l'on ne distingue plus la note suivante.
    const opacite = Math.min(1, Math.max(a, aFin) * 3.2);

    // ─── La queue d'une tenue ────────────────────────────────────────────────
    // Dessinée avant la tête, donc dessous : c'est la tête qu'on vise, et elle
    // doit rester nette là où les deux se recouvrent.
    if (n.tenue) {
      const yFin = Math.min(aFin * yLigne, yLigne);
      const yTete = Math.min(y, yLigne);
      const largeur = rayon * 0.9;
      c.beginPath();
      c.roundRect(x - largeur / 2, yFin, largeur, Math.max(0, yTete - yFin), largeur / 2);
      // Une tenue en cours s'allume : c'est le seul retour visuel qui dit
      // « continue », et il doit se voir sans quitter la ligne de frappe des
      // yeux.
      c.fillStyle = enTenue
        ? `rgba(255, 255, 255, ${0.55 * opacite})`
        : couleurVoie(vue.couleur, n.voie, 0.42 * opacite);
      c.fill();
    }

    if (vue.jugees.has(i)) continue; // tête déjà frappée : seule la queue reste

    c.beginPath();
    c.roundRect(x - rayon, y - rayon * 0.62, rayon * 2, rayon * 1.24, rayon * 0.5);
    c.fillStyle = couleurVoie(vue.couleur, n.voie, opacite);
    c.fill();

    c.lineWidth = 2;
    c.strokeStyle = `rgba(255, 255, 255, ${0.5 * opacite})`;
    c.stroke();
  }
}

function eclats(
  c: CanvasRenderingContext2D, vue: Vue, largeurVoie: number, yLigne: number,
): void {
  for (const e of vue.eclats) {
    const age = vue.position - e.quand;
    if (age < 0 || age > 0.4) continue;
    const t = age / 0.4;
    const x = (e.voie + 0.5) * largeurVoie;
    const rayon = largeurVoie * (0.22 + t * 0.42);

    c.beginPath();
    c.arc(x, yLigne, rayon, 0, Math.PI * 2);
    c.lineWidth = 3 * (1 - t);
    // Le blanc pour une frappe juste, la couleur du rouge pour une manquée :
    // on distingue les deux du coin de l'œil, sans lire.
    c.strokeStyle = e.qualite > 0
      ? `rgba(255, 255, 255, ${(1 - t) * e.qualite})`
      : `rgba(255, 90, 110, ${(1 - t) * 0.8})`;
    c.stroke();
  }
}
