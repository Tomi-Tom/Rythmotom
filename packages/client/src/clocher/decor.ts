/**
 * Le décor du clocher, cuit une fois par taille d'écran.
 *
 * Deux plans : la **cabine** (pierre, beffroi, ouverture des abat-sons,
 * planche des couloirs, traverse, clavier) et les **rais** du soleil couchant,
 * sur une toile à part dont seule l'opacité varie ensuite — une propriété que
 * le compositeur anime sans repeindre.
 *
 * Rien ici ne tourne pendant la partie.
 */
import type { Geometrie } from './geometrie.js';
import {
  abatSons, chaleur, chene, ciel, faisceaux, pierre, rais, toits, vignette, type Ctx,
} from './matieres.js';

export type SorteDecor = 'piste' | 'accueil' | 'mur';

/** Le mur, la poutre du beffroi et les cloches pendues : commun à tous les écrans. */
function beffroi(c: Ctx, g: Geometrie): void {
  const y = Math.max(0, g.oy - 30);
  const yb = (g.cloches[0]?.y ?? 8) - 8;
  chene(c, 0, y, g.largeur, Math.max(56, yb + 56 - y), 5, '#3a2a1c');
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.fillRect(0, yb + 56, g.largeur, 10);
}

export function peindreCabine(c: Ctx, g: Geometrie, sorte: SorteDecor, grain: boolean): void {
  pierre(c, 0, 0, g.largeur, g.hauteur, sorte === 'accueil' ? 3 : 11, grain);
  if (sorte === 'mur') {
    vignette(c, g.largeur, g.hauteur, 0.7);
    return;
  }
  if (sorte === 'accueil') {
    accueil(c, g);
    return;
  }
  if (g.ouverture !== null) {
    const o = g.ouverture;
    abatSons(c, o.x, o.y, o.l, o.h, [o.x + o.l * 0.46, o.y + o.h * 0.74, 30]);
  }
  beffroi(c, g);
  // La planche de guidage des fils.
  const p = g.planche;
  const yp = (g.cloches[0]?.y ?? 0) + 48;
  chene(c, p.x, yp, p.l, g.hauteur - yp, 8, '#241912', 'v');
  const ombre = c.createLinearGradient(p.x, 0, p.x + p.l, 0);
  ombre.addColorStop(0, 'rgba(0,0,0,.55)');
  ombre.addColorStop(0.06, 'rgba(0,0,0,0)');
  ombre.addColorStop(0.94, 'rgba(0,0,0,0)');
  ombre.addColorStop(1, 'rgba(0,0,0,.55)');
  c.fillStyle = ombre;
  c.fillRect(p.x, yp, p.l, g.hauteur - yp);
  // Les séparations, très discrètes, entre les couloirs.
  c.fillStyle = 'rgba(0,0,0,.35)';
  for (let i = 1; i < g.voies.length; i += 1) {
    const x = ((g.voies[i - 1] as number) + (g.voies[i] as number)) / 2;
    c.fillRect(x - 1, g.haut, 2, g.hauteur - g.haut);
  }
  // Les fils de fer, de chaque cloche à sa touche.
  g.voies.forEach((x, i) => {
    const cl = g.cloches[i];
    const y0 = cl === undefined ? g.haut : cl.y + cl.l * 0.95;
    c.fillStyle = '#121010';
    c.fillRect(x - 2 * g.k, y0, 4 * g.k, g.touche.y - y0);
    c.fillStyle = 'rgba(255,220,170,.28)';
    c.fillRect(x - 1 * g.k, y0, 1 * g.k, g.touche.y - y0);
  });
  // La traverse de la ligne de frappe, et ses guides en creux.
  const t = g.traverse;
  chene(c, t.x, t.y, t.l, t.h, 21, '#5a3f2a');
  c.fillStyle = 'rgba(255,230,190,.18)';
  c.fillRect(t.x, t.y, t.l, 3);
  c.fillStyle = 'rgba(0,0,0,.5)';
  c.fillRect(t.x, t.y + t.h - 3, t.l, 6);
  const k = g.k;
  g.voies.forEach((x) => {
    c.save();
    c.beginPath();
    c.roundRect(x - 64 * k, g.ligne - 22 * k, 128 * k, 44 * k, 22 * k);
    c.fillStyle = '#140d07';
    c.fill();
    c.lineWidth = 5 * k;
    c.strokeStyle = '#b98a44';
    c.stroke();
    c.lineWidth = 1.5 * k;
    c.strokeStyle = 'rgba(255,236,190,.6)';
    c.beginPath();
    c.roundRect(x - 61 * k, g.ligne - 19 * k, 122 * k, 38 * k, 19 * k);
    c.stroke();
    c.restore();
  });
  // Le cadre du clavier.
  const cl = g.clavier;
  chene(c, cl.x, cl.y, cl.l, cl.h, 31, '#2d2017');
  c.fillStyle = 'rgba(0,0,0,.45)';
  c.fillRect(cl.x, cl.y, cl.l, 14);
  // La chaleur qui entre par l'ouverture.
  if (g.ouverture !== null) {
    chaleur(c, g.ouverture.x + 130, g.ouverture.y + 240, 900, 0.32, g.largeur, g.hauteur);
  } else {
    chaleur(c, 0, 0, g.largeur * 1.1, 0.26, g.largeur, g.hauteur);
  }
  vignette(c, g.largeur, g.hauteur, 0.78);
}

/** L'accueil : la grande baie des abat-sons derrière les cloches, au couchant. */
function accueil(c: Ctx, g: Geometrie): void {
  const { ox, oy } = g;
  if (g.mode === 'paysage') {
    abatSons(c, 640 + ox, 40 + oy, 640, 700, [960 + ox, 520 + oy, 40]);
    // Les contre-fiches du beffroi devant la baie.
    c.save();
    c.translate(600 + ox, 80 + oy);
    c.rotate(0.9);
    chene(c, 0, -20, 420, 40, 6, '#33251a');
    c.restore();
    c.save();
    c.translate(1320 + ox, 80 + oy);
    c.rotate(Math.PI - 0.9);
    chene(c, 0, -20, 420, 40, 7, '#33251a');
    c.restore();
  }
  beffroi(c, g);
  chene(c, 0, g.hauteur - 70, g.largeur, 70, 9, '#2a1e15');
  chaleur(c, 960 + ox, 420 + oy, 1100, 0.28, g.largeur, g.hauteur);
  vignette(c, g.largeur, g.hauteur, 0.7);
}

/** Les rais, sur leur propre toile. */
export function peindreRais(c: Ctx, g: Geometrie, sorte: SorteDecor): void {
  if (sorte === 'piste') {
    if (g.ouverture !== null) {
      const o = g.ouverture;
      rais(c, o.x + o.l + 2, o.y + 40, 0.42, 5, 44, [g.planche.x, 0, g.planche.l, g.hauteur]);
    } else {
      rais(c, -40, 120, 0.62, 4, 60, [g.planche.x, 0, g.planche.l, g.hauteur]);
    }
  } else if (sorte === 'accueil' && g.mode === 'paysage') {
    faisceaux(c, 960 + g.ox, 300 + g.oy, g.hauteur, [
      [520 + g.ox, 70], [820 + g.ox, 110], [1130 + g.ox, 80], [1480 + g.ox, 130], [1860 + g.ox, 90],
    ]);
  }
}

/** Le ciel plein écran de « À toute volée ! ». */
export function peindreVolee(c: Ctx, l: number, h: number): void {
  ciel(c, 0, 0, l, h, [l * 0.27, h * 0.76, 60]);
  toits(c, -20, h * 0.8, l + 40, 77, Math.max(1, h / 720));
}
