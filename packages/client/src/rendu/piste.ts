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

import {
  ECART_RAFALE, NB_VOIES, avancementDe, visible, type NoteDeVoie,
} from '@rythmotom/engine';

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
  /** Les notes manquées : elles continuent leur course au lieu de s'effacer. */
  readonly ratees: ReadonlySet<number>;
  /** Les tenues qu'un doigt maintient en ce moment. */
  readonly tenues: ReadonlySet<number>;
  readonly onde: Uint8Array<ArrayBuffer> | null;
  /*
   * Les deux images précédentes de l'onde.
   *
   * Un phosphore ne s'éteint pas d'une image à l'autre : sans elles, le tracé
   * saute, et l'on voit un graphique au lieu d'un tube.
   */
  readonly ondePrecedente?: Uint8Array<ArrayBuffer> | null;
  readonly ondeAvantPrecedente?: Uint8Array<ArrayBuffer> | null;
  /** L'instant de la dernière note manquée, pour coucher l'onde. */
  readonly derniereManque?: number | null;
  readonly eclats: readonly Eclat[];
  /** Les marques laissées par les notes manquées, sur la ligne de frappe. */
  readonly cicatrices?: readonly Cicatrice[];
  readonly enfoncees: readonly boolean[];
  /** Position dans la mesure, de 0 à 1 : fait respirer la ligne de frappe. */
  readonly pulsation: number;
}

/** Ce qu'une note manquée laisse derrière elle. */
export interface Cicatrice {
  readonly voie: number;
  /** Instant audio de la manque. */
  readonly quand: number;
}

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

export function dessiner(c: CanvasRenderingContext2D, vue: Vue): void {
  const { largeur: L, hauteur: H } = vue;
  const largeurVoie = L / NB_VOIES;
  const yLigne = H * LIGNE;

  c.clearRect(0, 0, L, H);

  fondEtOnde(c, vue, yLigne);
  colonnes(c, vue, largeurVoie, H);
  ligneDeFrappe(c, vue, L, yLigne, largeurVoie);
  liaisons(c, vue, largeurVoie, yLigne);
  notes(c, vue, largeurVoie, H, yLigne);
  eclats(c, vue, largeurVoie, yLigne);
  cicatrices(c, vue, largeurVoie, yLigne);
}

/** Deux notes sont-elles le même instant ? */
const MEME_INSTANT = 0.005;

/**
 * La barre qui relie deux notes simultanées.
 *
 * Sans elle, une double note se lit comme deux pastilles indépendantes qui se
 * trouvent tomber ensemble, et l'œil les traite l'une après l'autre — c'est-à-dire
 * trop tard. La barre en fait **une seule figure** : on voit venir un objet
 * large, on prépare deux doigts, et l'accent se joue au lieu de se subir.
 *
 * C'est la convention de tout le genre, du *jump* de Dance Dance Revolution aux
 * notes doubles de maimai, et elle n'a jamais eu besoin d'être expliquée à
 * personne : deux choses reliées se prennent ensemble.
 *
 * Dessinée avant les têtes, donc dessous : ce sont les disques qu'on vise.
 */
function liaisons(
  c: CanvasRenderingContext2D, vue: Vue, largeurVoie: number, yLigne: number,
): void {
  const rayon = Math.min(largeurVoie * 0.3, 27);

  for (let i = vue.curseur; i < vue.notes.length - 1; i += 1) {
    const a = vue.notes[i] as NoteDeVoie;
    const b = vue.notes[i + 1] as NoteDeVoie;
    if (Math.abs(a.instant - b.instant) > MEME_INSTANT) continue;
    // Les deux têtes frappées : il ne reste rien à relier.
    if (vue.jugees.has(i) && vue.jugees.has(i + 1)) continue;

    const av = avancementDe(a.instant, vue.position, vue.anticipation);
    if (av > 1.08) continue;
    if (!visible(av)) break; // triées : tout le reste est plus loin

    const y = av * yLigne;
    const xa = (Math.min(a.voie, b.voie) + 0.5) * largeurVoie;
    const xb = (Math.max(a.voie, b.voie) + 0.5) * largeurVoie;
    const opacite = Math.min(1, av * 3.2);
    const epaisseur = rayon * 0.5;

    const barre = c.createLinearGradient(xa, 0, xb, 0);
    barre.addColorStop(0, couleurVoie(vue.couleur, Math.min(a.voie, b.voie), 0.9 * opacite));
    barre.addColorStop(0.5, `rgba(255, 255, 255, ${0.55 * opacite})`);
    barre.addColorStop(1, couleurVoie(vue.couleur, Math.max(a.voie, b.voie), 0.9 * opacite));

    c.beginPath();
    c.roundRect(xa, y - epaisseur / 2, xb - xa, epaisseur, epaisseur / 2);
    c.fillStyle = barre;
    c.fill();

    c.lineWidth = 1.5;
    c.strokeStyle = `rgba(255, 255, 255, ${0.35 * opacite})`;
    c.stroke();
  }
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
  const amplitude = Math.min(H * 0.16, 120)
    * affaissementDe(vue.derniereManque ?? null, vue.position);

  /*
   * La rémanence : le tampon courant plein, les deux précédents en alpha
   * décroissante. C'est ce qui sépare un tube d'un graphique — le tracé garde
   * une trace de là où il était, et l'œil lit un mouvement au lieu d'une
   * succession d'états.
   */
  const tampons = [onde, vue.ondePrecedente, vue.ondeAvantPrecedente]
    .filter((t): t is Uint8Array<ArrayBuffer> => t !== null && t !== undefined);

  tampons.forEach((tampon, rang) => {
    if (tampon.length === 0) return;
    c.beginPath();
    for (let i = 0; i < tampon.length; i += 1) {
      const x = (i / (tampon.length - 1)) * L;
      const y = milieu + (((tampon[i] as number) - 128) / 128) * amplitude;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.strokeStyle = couleurVoie(vue.couleur, 2, 0.3 * (1 - rang * 0.35));
    c.lineWidth = 2;
    c.stroke();
  });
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

/**
 * Les cicatrices : une note manquée brûle la ligne de frappe deux secondes.
 *
 * Ambre, comme le verdict RATÉ, et sur la colonne exacte : la trace dit où
 * l'on a manqué, pas seulement qu'on a manqué. Deux secondes, c'est assez pour
 * qu'une rafale ratée laisse trois marques côte à côte — ce qui se lit d'un
 * coup d'œil, alors que trois « RATÉ » successifs ne laissent rien.
 */
function cicatrices(
  c: CanvasRenderingContext2D, vue: Vue, largeurVoie: number, yLigne: number,
): void {
  for (const cic of vue.cicatrices ?? []) {
    const alpha = cicatriseA(cic.quand, vue.position);
    if (alpha <= 0) continue;
    const x = (cic.voie + 0.5) * largeurVoie;
    c.beginPath();
    c.arc(x, yLigne, largeurVoie * 0.32, 0, Math.PI * 2);
    c.strokeStyle = `rgba(245, 185, 66, ${alpha * 0.55})`;
    c.lineWidth = 2;
    c.stroke();
  }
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

/**
 * La ligne de frappe, et ses quatre récepteurs.
 *
 * Un simple trait ne dit pas *où* frapper — il dit *quand*. Les jeux de rythme
 * japonais posent donc un **anneau par voie** à l'endroit exact où la note doit
 * arriver : l'œil apprend à superposer deux cercles, ce qui est un jugement
 * beaucoup plus fin que « la pastille a-t-elle franchi le trait ».
 *
 * L'anneau pulse au tempo. C'est le métronome visible, et il permet de se
 * remettre en place après un trou sans attendre la note suivante.
 */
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

function ligneDeFrappe(
  c: CanvasRenderingContext2D, vue: Vue, L: number, y: number, largeurVoie: number,
): void {
  const souffle = intensiteRespirationDe(vue.pulsation);

  const lueur = c.createLinearGradient(0, y - 40, 0, y + 20);
  lueur.addColorStop(0, couleurVoie(vue.couleur, 2, 0));
  lueur.addColorStop(0.7, couleurVoie(vue.couleur, 2, 0.1 * souffle));
  lueur.addColorStop(1, couleurVoie(vue.couleur, 2, 0));
  c.fillStyle = lueur;
  c.fillRect(0, y - 40, L, 60);

  c.fillStyle = `rgba(255, 255, 255, ${0.1 + souffle * 0.1})`;
  c.fillRect(0, y - 1, L, 2);

  /*
   * La graticule : trois traits fins entre les colonnes, qui s'allument au
   * même rythme. C'est le quadrillage d'un oscilloscope — il ne sert à rien
   * de plus qu'à dire que l'écran est un tube, et à donner à la respiration
   * quelque chose à éclairer qui ne soit pas la cible elle-même.
   */
  for (let voie = 1; voie < NB_VOIES; voie += 1) {
    const x = voie * largeurVoie;
    c.beginPath();
    c.moveTo(x, y - 30);
    c.lineTo(x, y + 10);
    c.strokeStyle = `rgba(124, 249, 208, ${0.06 + souffle * 0.1})`;
    c.lineWidth = 1;
    c.stroke();
  }

  const rayon = Math.min(largeurVoie * 0.34, 30);
  for (let voie = 0; voie < NB_VOIES; voie += 1) {
    const x = (voie + 0.5) * largeurVoie;
    const enfoncee = vue.enfoncees[voie] === true;

    // L'anneau extérieur respire ; l'intérieur ne bouge pas, pour que la cible
    // reste au même endroit — rien ne doit changer de taille sous l'œil au
    // moment décisif.
    c.beginPath();
    c.arc(x, y, rayon * (1 + 0.08 * souffle), 0, Math.PI * 2);
    c.strokeStyle = enfoncee
      ? couleurVoie(vue.couleur, voie, 0.95)
      : `rgba(255, 255, 255, ${0.22 + souffle * 0.1})`;
    c.lineWidth = enfoncee ? 4 : 2;
    c.stroke();

    c.beginPath();
    c.arc(x, y, rayon * 0.66, 0, Math.PI * 2);
    c.strokeStyle = couleurVoie(vue.couleur, voie, enfoncee ? 0.6 : 0.24);
    c.lineWidth = 1.5;
    c.stroke();

    if (enfoncee) {
      c.beginPath();
      c.arc(x, y, rayon * 0.9, 0, Math.PI * 2);
      c.fillStyle = couleurVoie(vue.couleur, voie, 0.16);
      c.fill();
    }
  }
}

/**
 * Les notes : des disques cerclés de blanc, et un ruban pour les tenues.
 *
 * Le rectangle arrondi du premier jet se lisait mal contre la ligne de frappe —
 * deux formes plates qui se croisent ne donnent aucun repère de superposition.
 * Le **cercle** en donne un : on voit la note entrer dans l'anneau du récepteur,
 * et l'instant juste est celui où les deux sont concentriques. C'est la forme
 * qu'emploient tous les jeux de rythme japonais, et ce n'est pas un hasard.
 *
 * L'anneau blanc autour du disque fait le reste du travail : sur un fond sombre
 * saturé de couleurs, c'est le contour clair qui rend la note lisible du coin de
 * l'œil, pas sa teinte.
 */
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

function notes(
  c: CanvasRenderingContext2D, vue: Vue, largeurVoie: number, H: number, yLigne: number,
): void {
  const rayon = Math.min(largeurVoie * 0.3, 27);

  for (let i = vue.curseur; i < vue.notes.length; i += 1) {
    const n = vue.notes[i] as NoteDeVoie;
    const a = avancementDe(n.instant, vue.position, vue.anticipation);
    const aFin = avancementDe(n.fin, vue.position, vue.anticipation);
    const ratee = vue.ratees.has(i);

    /*
     * Une note manquée descend jusqu'à sortir de l'écran.
     *
     * La ligne de frappe est à 82 % de la hauteur, donc le bas de l'écran est à
     * 1 / 0,82 ≈ 1,22 d'avancement ; on va un peu au-delà pour que la sortie
     * soit franche. Avant, toute note jugée disparaissait sur place, y compris
     * manquée : on ne voyait pas ce qu'on avait laissé passer, et une rafale
     * ratée effaçait un morceau de la piste sous les yeux.
     */
    const sortie = ratee ? 1.35 : 1.08;
    // Une tenue reste à l'écran tant que sa **queue** n'est pas passée : la
    // juger sur sa tête la ferait disparaître pendant qu'on la tient encore.
    if (a > sortie && aFin > sortie) continue;
    if (a < 0 && aFin < 0) break; // triées : tout le reste est plus loin

    const enTenue = vue.tenues.has(i);
    if (vue.jugees.has(i) && !enTenue && !ratee) continue;

    const x = (n.voie + 0.5) * largeurVoie;
    const y = a * yLigne;
    // Les notes lointaines s'effacent : sans cela, le haut de la piste devient
    // un mur de pastilles où l'on ne distingue plus la note suivante.
    const opacite = Math.min(1, Math.max(a, aFin) * 3.2);

    // ─── Le ruban d'une tenue ────────────────────────────────────────────────
    // Dessiné avant la tête, donc dessous : c'est la tête qu'on vise, et elle
    // doit rester nette là où les deux se recouvrent.
    if (n.tenue) {
      const yFin = Math.min(aFin * yLigne, yLigne);
      const yTete = Math.min(y, yLigne);
      const largeur = rayon * 1.05;
      const hauteur = Math.max(0, yTete - yFin);

      const ruban = c.createLinearGradient(x - largeur / 2, 0, x + largeur / 2, 0);
      if (ratee) {
        // Lâchée ou jamais prise : le ruban finit sa course en rouge, et l'on
        // voit la longueur exacte qu'on n'a pas tenue.
        const reste = Math.max(0, 1 - Math.max(0, a - 1) / 0.35);
        ruban.addColorStop(0, `rgba(255, 78, 122, ${0.1 * reste})`);
        ruban.addColorStop(0.5, `rgba(255, 78, 122, ${0.34 * reste})`);
        ruban.addColorStop(1, `rgba(255, 78, 122, ${0.1 * reste})`);
      } else if (enTenue) {
        // Une tenue en cours s'allume par le centre : c'est le seul retour
        // visuel qui dit « continue », et il se voit sans quitter la ligne de
        // frappe des yeux.
        ruban.addColorStop(0, couleurVoie(vue.couleur, n.voie, 0.35));
        ruban.addColorStop(0.5, `rgba(255, 255, 255, ${0.75 * opacite})`);
        ruban.addColorStop(1, couleurVoie(vue.couleur, n.voie, 0.35));
      } else {
        ruban.addColorStop(0, couleurVoie(vue.couleur, n.voie, 0.18 * opacite));
        ruban.addColorStop(0.5, couleurVoie(vue.couleur, n.voie, 0.62 * opacite));
        ruban.addColorStop(1, couleurVoie(vue.couleur, n.voie, 0.18 * opacite));
      }

      c.beginPath();
      c.roundRect(x - largeur / 2, yFin, largeur, hauteur, largeur / 2);
      c.fillStyle = ruban;
      c.fill();
    }

    if (vue.jugees.has(i) && !ratee) continue; // tête frappée : seul le ruban reste

    /*
     * Une note manquée s'éteint en tombant.
     *
     * Creuse, sans halo, sans reflet, dans le rouge du signal : elle n'est plus
     * une cible, et rien dans son dessin ne doit encore inviter à la frapper.
     * On l'efface progressivement pendant sa descente, sans quoi elle sortirait
     * de l'écran en pleine lumière et volerait l'attention aux notes qui
     * arrivent.
     */
    if (ratee) {
      const reste = Math.max(0, 1 - (a - 1) / 0.35);
      const alpha = 0.5 * reste;
      c.beginPath();
      c.arc(x, y, rayon * 0.86, 0, Math.PI * 2);
      c.lineWidth = 2;
      c.strokeStyle = `rgba(255, 78, 122, ${alpha})`;
      c.stroke();
      continue;
    }

    /*
     * La dernière note d'une rafale tremble.
     *
     * Une note qui suit la précédente de moins de `ECART_RAFALE` et que rien
     * ne suit d'aussi près ferme une suite rapide. C'est le seul endroit du
     * jeu où l'image bouge sans qu'on l'ait demandé, et c'est ce qui lui donne
     * son poids.
     */
    const precedente = vue.notes[i - 1];
    const suivante = vue.notes[i + 1];
    const finDeRafale = precedente !== undefined
      && n.instant - precedente.instant <= ECART_RAFALE
      && (suivante === undefined || suivante.instant - n.instant > ECART_RAFALE);

    c.save();
    if (finDeRafale) {
      const [dx, dy] = secousseDe(vue.position);
      c.translate(dx, dy);
    }

    // Le disque, son halo et son cerclage blanc.
    const halo = c.createRadialGradient(x, y, rayon * 0.2, x, y, rayon * 1.35);
    halo.addColorStop(0, couleurVoie(vue.couleur, n.voie, 0.5 * opacite));
    halo.addColorStop(1, couleurVoie(vue.couleur, n.voie, 0));
    c.beginPath();
    c.arc(x, y, rayon * 1.35, 0, Math.PI * 2);
    c.fillStyle = halo;
    c.fill();

    const corps = c.createLinearGradient(x, y - rayon, x, y + rayon);
    corps.addColorStop(0, couleurVoie(vue.couleur, Math.min(NB_VOIES - 1, n.voie + 1), opacite));
    corps.addColorStop(1, couleurVoie(vue.couleur, n.voie, opacite));
    c.beginPath();
    c.arc(x, y, rayon, 0, Math.PI * 2);
    c.fillStyle = corps;
    c.fill();

    c.lineWidth = 2.5;
    c.strokeStyle = `rgba(255, 255, 255, ${0.85 * opacite})`;
    c.stroke();

    // Un reflet en haut à gauche : deux disques identiques se confondent, un
    // reflet leur donne du volume et sépare les notes qui se suivent.
    c.beginPath();
    c.arc(x - rayon * 0.28, y - rayon * 0.32, rayon * 0.3, 0, Math.PI * 2);
    c.fillStyle = `rgba(255, 255, 255, ${0.32 * opacite})`;
    c.fill();

    c.restore();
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

    // Deux anneaux qui s'écartent, comme une pierre dans l'eau : c'est la
    // marque du genre, et elle se lit plus vite qu'un seul cercle parce que
    // l'œil perçoit l'écartement avant la taille.
    for (const [decalage, epaisseur] of [[0, 3], [0.35, 1.5]] as const) {
      const avance = Math.max(0, t - decalage);
      if (avance <= 0) continue;
      c.beginPath();
      c.arc(x, yLigne, largeurVoie * (0.2 + avance * 0.5), 0, Math.PI * 2);
      c.lineWidth = epaisseur * (1 - t);
      c.strokeStyle = e.qualite > 0
        ? `rgba(255, 255, 255, ${(1 - t) * e.qualite * 0.9})`
        : `rgba(255, 78, 122, ${(1 - t) * 0.85})`;
      c.stroke();
    }
  }
}
