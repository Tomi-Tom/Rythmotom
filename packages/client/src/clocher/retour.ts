/**
 * Le retour d'une frappe, dans la même image.
 *
 * ─── POURQUOI PAS REACT ─────────────────────────────────────────────────────
 *
 * Une frappe passait par `setState` : React rendait l'écran entier, le
 * verdict montait en différé, et la touche enfoncée n'existait que dans le
 * canvas, à l'image suivante de la boucle. Entre le doigt et ce qu'on voit, il
 * y avait un rendu de plus — à 60 images par seconde, une image entière.
 *
 * Ce module est appelé **depuis le gestionnaire de touche**, juste après le
 * jugement. Il ne fait que poser des classes, écrire deux nombres et lancer
 * des animations Web Animations : rien qui attende la boucle, rien qui passe
 * par React. Le navigateur peint le tout à l'image qui suit le geste.
 *
 * Le jugement, lui, ne change pas : ce module ne lit que son résultat.
 *
 * ─── CE QUI VIT AUTOUR DES COULOIRS, JAMAIS DESSUS ──────────────────────────
 *
 * Le verdict s'écrit au-dessus du guide, sur son couloir ; la lumière d'une
 * bonne frappe monte le long du fil ; les éclats de bronze jaillissent de la
 * traverse. La salve de cinquante éclaire le décor de part et d'autre des
 * couloirs, sans jamais les recouvrir.
 */
import { FENETRE, MULTIPLICATEUR_MAX, SERIE_PAR_CRAN, VERDICT, toutParfait, type Compte, type Verdict } from '@rythmotom/engine';

import { balancer } from './Cloche.js';
import type { Geometrie } from './geometrie.js';

/**
 * Combien de mots pour une frappe réussie : trois (« Parfait », « Bien »,
 * « Juste ») ou deux (« Parfait », « Bien »). Le compte et les points gardent
 * toujours leurs trois niveaux ; seul l'écran les fond. Question posée à Tom :
 * passer à `2` suffit, rien d'autre ne bouge.
 */
export const MOTS_DE_REUSSITE: 2 | 3 = 3;

/** Les mots du clocher pour chaque verdict. */
export const MOTS: Readonly<Record<Verdict, string>> = {
  [VERDICT.PARFAIT]: 'Parfait',
  [VERDICT.BIEN]: 'Bien',
  [VERDICT.PASSABLE]: MOTS_DE_REUSSITE === 3 ? 'Juste' : 'Bien',
  [VERDICT.MANQUEE]: 'Raté',
  [VERDICT.TENUE]: 'Tenu',
  [VERDICT.LACHEE]: 'Lâché',
  [VERDICT.DANS_LE_VIDE]: '',
};

/**
 * « Tôt » ou « tard », sous le verdict, quand l'écart est net.
 *
 * `ecart` est l'instant de la note moins celui de la frappe : positif, la
 * note était encore à venir. On ne le dit que d'une frappe réussie qui n'est
 * pas parfaite (au-delà de la fenêtre « parfait ») : c'est là que l'indication
 * aide à se régler, et c'est assez rare pour rester discret.
 */
export function sensDe(v: Verdict, ecart: number): 'tôt' | 'tard' | null {
  if (v !== VERDICT.PARFAIT && v !== VERDICT.BIEN && v !== VERDICT.PASSABLE) return null;
  if (Math.abs(ecart) <= FENETRE.PARFAIT) return null;
  return ecart > 0 ? 'tôt' : 'tard';
}

/**
 * Le couchant : de 0 (après-midi) à 1 (soleil bas), au fil du morceau.
 *
 * Une courbe et non une droite : le soleil descend lentement d'abord, puis
 * plus vite à l'approche de l'horizon. Rien ne bouge d'une image à l'autre de
 * façon visible : c'est à la fin du morceau qu'on s'aperçoit que la lumière a
 * changé.
 */
export function couchantDe(position: number, duree: number): number {
  if (!(duree > 0)) return 0;
  const p = Math.max(0, Math.min(1, position / duree));
  return p * p * (1.6 - 0.6 * p);
}

/** Tous les combien la série déclenche une volée. */
export const SALVE = 50;

/** La série a-t-elle franchi un multiple de `SALVE` ? */
export const franchitSalve = (avant: number, apres: number): boolean =>
  apres > avant && apres > 0 && Math.floor(apres / SALVE) > Math.floor(avant / SALVE);

/**
 * Un morceau joué sans une fausse note : chaque frappe parfaite, chaque corde
 * tenue jusqu'au bout. C'est `toutParfait` du moteur, qui compte depuis le
 * 14 nov. les tenues menées au bout ; le nom reste celui du clocher.
 */
export const sansUneFausseNote = (c: Compte): boolean => toutParfait(c);

/** En dessous, il n'y avait pas de série à briser. */
const SERIE_VISIBLE = 5;

export interface Elements {
  readonly touches: readonly (HTMLElement | null)[];
  readonly verdicts: readonly (HTMLElement | null)[];
  readonly flashs: readonly (HTMLElement | null)[];
  readonly anneaux: readonly (HTMLElement | null)[];
  readonly cloches: readonly (HTMLElement | null)[];
  readonly serie: HTMLElement | null;
  readonly serieNombre: HTMLElement | null;
  readonly serieMult: HTMLElement | null;
  readonly score: HTMLElement | null;
  readonly salveTexte: HTMLElement | null;
  readonly lueur: HTMLElement | null;
  readonly pigeons: HTMLElement | null;
  readonly eclats: HTMLCanvasElement | null;
}

interface Particule {
  x: number; y: number; vx: number; vy: number; vie: number; t: number; r: number; c: string;
}

export interface Retour {
  enfoncer(voie: number, bas: boolean): void;
  /** `ecart` : instant de la note moins instant de la frappe, pour « tôt / tard ». */
  verdict(voie: number, v: Verdict, ecart?: number): void;
  compte(apres: Compte, avant: Compte): void;
  /**
   * La corde se tend : une tenue commence (`oui`) ou finit. La cloche penche
   * tout de suite et reste penchée tant qu'on tient ; au relâché, elle repart
   * en balancement amorti.
   */
  tendre(voie: number, oui: boolean): void;
  /** À chaque image de la boucle : les éclats retombent. */
  image(dt: number): void;
  /** La zone des éclats, en unités de scène. */
  readonly zone: { x: number; y: number; l: number; h: number };
}

const lirePalier = (): string => document.documentElement.dataset.palier ?? 'haut';
const lireReduit = (): boolean => document.documentElement.dataset.mouvement === 'reduit';

const peutAnimer = (el: Element | null): el is HTMLElement =>
  el !== null && typeof (el as HTMLElement).animate === 'function';

export function creerRetour(el: Elements, g: Geometrie, resolution: number): Retour {
  const encours: (Animation | null)[] = [null, null, null, null];
  let particules: Particule[] = [];
  let sale = false;
  const zone = {
    x: g.planche.x - 120, y: g.ligne - 420, l: g.planche.l + 240, h: 520,
  };
  const ctx = el.eclats?.getContext('2d') ?? null;
  if (el.eclats !== null && ctx !== null) {
    el.eclats.width = Math.round(zone.l * resolution);
    el.eclats.height = Math.round(zone.h * resolution);
    ctx.setTransform(resolution, 0, 0, resolution, -zone.x * resolution, -zone.y * resolution);
  }

  function eclats(voie: number, n: number, chaud: boolean): void {
    const palier = lirePalier();
    if (palier === 'bas' || lireReduit()) return;
    const max = palier === 'haut' ? 120 : 40;
    const x0 = g.voies[voie] as number;
    for (let i = 0; i < n && particules.length < max; i += 1) {
      const an = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = (180 + Math.random() * 420) * g.k;
      particules.push({
        x: x0 + (Math.random() - 0.5) * 100 * g.k, y: g.ligne,
        vx: Math.cos(an) * v, vy: Math.sin(an) * v,
        vie: 0.45 + Math.random() * 0.4, t: 0, r: (1.5 + Math.random() * 2.5) * g.k,
        c: chaud ? (Math.random() < 0.5 ? '255,226,160' : '255,190,110') : '180,190,170',
      });
    }
  }

  function montrer(voie: number, v: Verdict, ecart: number | undefined): void {
    const p = el.verdicts[voie] ?? null;
    if (!peutAnimer(p)) return;
    encours[voie]?.cancel();
    p.textContent = MOTS[v];
    // « tôt » ou « tard », en petit sous le mot, quand l'écart est net.
    const sens = ecart === undefined ? null : sensDe(v, ecart);
    if (sens !== null) {
      const petit = document.createElement('small');
      petit.className = 'verdict__sens';
      petit.textContent = sens;
      p.appendChild(petit);
    }
    p.className = `verdict verdict--${MOTS_DE_REUSSITE === 2 && v === VERDICT.PASSABLE ? VERDICT.BIEN : v}`;
    // Lisible dès la première image : le mot arrive grossi, jamais en fondu
    // depuis zéro. Il vit sous la traverse, hors du chemin des languettes,
    // et se pose sans remonter vers elles.
    encours[voie] = lireReduit()
      ? p.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 480 })
      : p.animate([
        { opacity: 1, transform: 'scale(1.3)' },
        { opacity: 1, transform: 'scale(1)', offset: 0.16 },
        { opacity: 1, transform: 'scale(1)', offset: 0.6 },
        { opacity: 0, transform: 'translateY(6px) scale(.97)' },
      ], { duration: 480, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }

  function flash(voie: number, rate: boolean, force: number, duree: number): void {
    const f = el.flashs[voie] ?? null;
    if (!peutAnimer(f)) return;
    f.classList.toggle('flash--rate', rate);
    f.animate([{ opacity: force }, { opacity: 0 }], { duration: duree, easing: 'ease-out' });
  }

  function salve(n: number): void {
    const reduit = lireReduit();
    const palier = lirePalier();
    el.cloches.forEach((c, i) => {
      window.setTimeout(() => balancer(c, 16, 1600, reduit), i * 70);
    });
    const t = el.salveTexte;
    if (peutAnimer(t)) {
      t.textContent = `${n} coups d’affilée !`;
      t.animate(reduit
        ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
        : [
          { opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(1)', offset: 0.15 },
          { opacity: 1, offset: 0.8 }, { opacity: 0, transform: 'translateY(-20px)' },
        ], { duration: 1700 });
    }
    // La lumière flambe autour des couloirs : la lueur est masquée sur eux.
    if (peutAnimer(el.lueur)) {
      el.lueur.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 1600 });
    }
    if (!reduit && palier !== 'bas' && el.pigeons !== null) {
      envol(el.pigeons, palier === 'haut' ? 9 : 5, g);
    }
  }

  /** L'inclinaison d'une cloche tirée par sa corde, en degrés. */
  const PENCHE = 5.5;
  const tendues: (Animation | null)[] = [null, null, null, null];

  return {
    zone,
    tendre(voie, oui) {
      const c = el.cloches[voie] ?? null;
      if (!peutAnimer(c)) return;
      const reduit = lireReduit();
      const avant = tendues[voie];
      if (oui) {
        avant?.cancel();
        // Immédiat sur la frappe : elle penche en 120 ms, dépasse un peu et se
        // pose. En mouvement réduit, elle s'éclaire au lieu de pencher.
        tendues[voie] = reduit
          ? c.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.3)' }], { duration: 120, fill: 'forwards' })
          : c.animate([
            { transform: 'rotate(0deg)' },
            { transform: `rotate(${PENCHE * 1.35}deg)`, offset: 0.45 },
            { transform: `rotate(${PENCHE}deg)` },
          ], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
        return;
      }
      if (avant === null || avant === undefined) return;
      avant.cancel();
      tendues[voie] = null;
      if (reduit) return;
      // Lâchée, la cloche part de sa pente et revient en se balançant.
      c.animate([
        { transform: `rotate(${PENCHE}deg)` },
        { transform: `rotate(${-PENCHE * 0.8}deg)`, offset: 0.28 },
        { transform: `rotate(${PENCHE * 0.4}deg)`, offset: 0.58 },
        { transform: `rotate(${-PENCHE * 0.15}deg)`, offset: 0.82 },
        { transform: 'rotate(0deg)' },
      ], { duration: 1100, easing: 'ease-out' });
    },
    enfoncer(voie, bas) {
      el.touches[voie]?.classList.toggle('touche--bas', bas);
    },
    verdict(voie, v, ecart) {
      if (v === VERDICT.DANS_LE_VIDE) {
        flash(voie, false, 0.25, 160);
        return;
      }
      montrer(voie, v, ecart);
      const reduit = lireReduit();
      if (v === VERDICT.PARFAIT || v === VERDICT.BIEN || v === VERDICT.PASSABLE) {
        flash(voie, false, v === VERDICT.PARFAIT ? 1 : 0.6, 260);
        balancer(el.cloches[voie] ?? null, v === VERDICT.PARFAIT ? 9 : 5, 900, reduit);
        const a = el.anneaux[voie] ?? null;
        if (v === VERDICT.PARFAIT && lirePalier() !== 'bas' && !reduit && peutAnimer(a)) {
          // Part vite et ralentit, comme une onde dans l'eau.
          a.animate([{ opacity: 1, transform: 'scale(.55)' }, { opacity: 0, transform: 'scale(1.35)' }], { duration: 380, easing: 'cubic-bezier(.15,.75,.3,1)' });
        }
        eclats(voie, v === VERDICT.PARFAIT ? 10 : 5, true);
      } else if (v === VERDICT.TENUE) {
        eclats(voie, 8, true);
        balancer(el.cloches[voie] ?? null, 5, 700, reduit);
      } else {
        flash(voie, true, 1, 420);
        eclats(voie, 4, false);
      }
    },
    compte(apres, avant) {
      const n = el.serieNombre;
      if (n !== null) n.textContent = String(apres.serie);
      el.serie?.classList.toggle('serie--vide', apres.serie < SERIE_VISIBLE);
      if (el.serieMult !== null) {
        el.serieMult.textContent = `×${Math.min(MULTIPLICATEUR_MAX, 1 + Math.floor(apres.serie / SERIE_PAR_CRAN))}`;
      }
      if (el.score !== null) el.score.textContent = apres.points.toLocaleString('fr-FR');
      const reduit = lireReduit();
      // Un cran gagné : le chiffre bat une fois.
      if (!reduit && peutAnimer(n) && apres.serie > avant.serie && apres.serie % SERIE_PAR_CRAN === 0) {
        n.animate([{ transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
      // La série casse : l'ancien nombre tombe.
      if (apres.serie === 0 && avant.serie >= SERIE_VISIBLE && !reduit && el.serie !== null) {
        const chute = document.createElement('b');
        chute.className = 'serie__chute';
        chute.textContent = String(avant.serie);
        el.serie.appendChild(chute);
        if (typeof chute.animate === 'function') {
          chute.animate(
            [{ transform: 'none', opacity: 1 }, { transform: 'translateY(160px) rotate(12deg)', opacity: 0 }],
            { duration: 420, easing: 'cubic-bezier(.5,0,.9,.5)' },
          ).onfinish = () => chute.remove();
        } else chute.remove();
      }
      if (franchitSalve(avant.serie, apres.serie)) salve(Math.floor(apres.serie / SALVE) * SALVE);
    },
    image(dt) {
      if (ctx === null || (particules.length === 0 && !sale)) return;
      ctx.clearRect(zone.x, zone.y, zone.l, zone.h);
      sale = false;
      const gravite = 900 * g.k;
      const restantes: Particule[] = [];
      for (const q of particules) {
        q.t += dt;
        if (q.t > q.vie) continue;
        q.vy += gravite * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        ctx.fillStyle = `rgba(${q.c},${(1 - q.t / q.vie).toFixed(2)})`;
        ctx.fillRect(q.x, q.y, q.r, q.r);
        restantes.push(q);
        sale = true;
      }
      particules = restantes;
    },
  };
}

/* ─── Les pigeons ─────────────────────────────────────────────────────────── */

const PIGEON = '<svg viewBox="0 0 70 40" aria-hidden="true"><path d="M14 24 C20 19 34 18 46 21 C52 18 57 18 60 21 C62 22 64 23 66 24 L60 25 C56 28 48 30 40 29 C32 30 22 29 14 28 L6 31 L8 25Z"/><g class="aile1"><path d="M26 22 C26 12 30 4 38 0 C40 8 42 14 42 22Z"/></g><g class="aile2"><path d="M26 25 C24 32 26 38 32 40 C38 36 42 30 42 26Z"/></g></svg>';

/**
 * Un envol de pigeons, qui partent du rebord et sortent par la gauche — jamais
 * au-dessus des couloirs.
 */
export function envol(couche: HTMLElement, n: number, g: Geometrie, vers: 'gauche' | 'large' = 'gauche'): void {
  const depart = vers === 'gauche'
    ? { x: (g.ouverture?.x ?? 0) + 80, y: (g.ouverture?.y ?? 100) + 60, dx: -520, dy: -260, duree: 1500 }
    : { x: -80, y: 200, dx: 2100, dy: -380, duree: 2600 };
  for (let i = 0; i < n; i += 1) {
    const p = document.createElement('div');
    p.className = 'pigeon';
    p.innerHTML = PIGEON;
    const s = 0.7 + Math.random() * 0.8;
    const ox = depart.x + Math.random() * 80;
    const oy = depart.y + Math.random() * 120;
    couche.appendChild(p);
    if (typeof p.animate !== 'function') { p.remove(); continue; }
    p.animate([
      { transform: `translate(${ox}px,${oy}px) scale(${s * 0.5})`, opacity: 0 },
      { transform: `translate(${ox + depart.dx * 0.2}px,${oy + depart.dy * 0.1 - 30}px) scale(${s * 0.8})`, opacity: 1, offset: 0.15 },
      { transform: `translate(${ox + depart.dx}px,${oy + depart.dy - Math.random() * 160}px) scale(${s * 1.3})`, opacity: 1 },
    ], { duration: depart.duree * (0.8 + Math.random() * 0.4), delay: i * 60, easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'forwards' })
      .onfinish = () => p.remove();
  }
}
