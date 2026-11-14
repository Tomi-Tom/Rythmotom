/**
 * Les matières du clocher, peintes à la main au canvas.
 *
 * Pierre, chêne, ciel du couchant, toits du village, lames des abat-sons :
 * tout est dessiné au chargement, sans une image téléchargée. Ces fonctions
 * ne servent qu'à **cuire** le décor une fois ; aucune ne tourne pendant que
 * les notes défilent.
 *
 * Le hasard est semé : le même décor revient à chaque visite, et deux
 * captures d'écran se comparent.
 */

export type Ctx = CanvasRenderingContext2D;

/** Un générateur congruentiel : rapide, reproductible, bien assez pour du grain. */
export function alea(graine: number): () => number {
  let s = graine >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function toile(l: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(l));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Bruit de valeur lissé : la base de toutes les matières. */
function bruitValeur(l: number, h: number, cellule: number, graine: number): Float32Array {
  const r = alea(graine);
  const gl = Math.ceil(l / cellule) + 2;
  const gh = Math.ceil(h / cellule) + 2;
  const g = new Float32Array(gl * gh);
  for (let i = 0; i < g.length; i += 1) g[i] = r();
  const out = new Float32Array(l * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < l; x += 1) {
      const fx = x / cellule;
      const fy = y / cellule;
      const ix = fx | 0;
      const iy = fy | 0;
      const tx = fx - ix;
      const ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const a = g[iy * gl + ix] as number;
      const b = g[iy * gl + ix + 1] as number;
      const c = g[(iy + 1) * gl + ix] as number;
      const d = g[(iy + 1) * gl + ix + 1] as number;
      out[y * l + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
  }
  return out;
}

/**
 * Le grain d'une surface, cuit à mi-résolution puis étiré.
 *
 * Plafonné à 1024 × 576 : au-delà, la cuisson coûte sans que l'œil voie la
 * différence, le grain est flou par nature.
 */
export function grain(c: Ctx, x: number, y: number, l: number, h: number, graine: number, force: number): void {
  const gl = Math.min(1024, Math.max(8, Math.round(l / 2)));
  const gh = Math.min(576, Math.max(8, Math.round(h / 2)));
  const n = bruitValeur(gl, gh, 3, graine);
  const n2 = bruitValeur(gl, gh, 40, graine + 7);
  const t = toile(gl, gh);
  const tc = t.getContext('2d');
  if (tc === null) return;
  const im = tc.createImageData(gl, gh);
  for (let i = 0; i < n.length; i += 1) {
    const v = ((n[i] as number) - 0.5) * 0.6 + ((n2[i] as number) - 0.5) * 0.9;
    const k = v > 0 ? 255 : 0;
    im.data[i * 4] = k;
    im.data[i * 4 + 1] = k;
    im.data[i * 4 + 2] = k;
    im.data[i * 4 + 3] = Math.abs(v) * 255 * force;
  }
  tc.putImageData(im, 0, 0);
  c.save();
  c.imageSmoothingEnabled = true;
  c.drawImage(t, x, y, l, h);
  c.restore();
}

/** Un mur de pierre de taille : assises irrégulières, arêtes éclairées. */
export function pierre(c: Ctx, x0: number, y0: number, l: number, h: number, graine: number, avecGrain: boolean): void {
  const a = alea(graine);
  c.save();
  c.beginPath();
  c.rect(x0, y0, l, h);
  c.clip();
  c.fillStyle = '#5e4f3d';
  c.fillRect(x0, y0, l, h);
  let y = y0 - 20;
  while (y < y0 + h) {
    const assise = 92 + a() * 34;
    let x = x0 - a() * 160;
    while (x < x0 + l) {
      const bl = 150 + a() * 190;
      const t = a();
      c.fillStyle = `rgb(${(118 + t * 30) | 0},${(99 + t * 26) | 0},${(76 + t * 22) | 0})`;
      const j = () => (a() - 0.5) * 5;
      c.beginPath();
      c.moveTo(x + 4 + j(), y + 4 + j());
      c.lineTo(x + bl - 4 + j(), y + 4 + j());
      c.lineTo(x + bl - 4 + j(), y + assise - 4 + j());
      c.lineTo(x + 4 + j(), y + assise - 4 + j());
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255,240,210,.10)';
      c.fillRect(x + 6, y + 5, bl - 12, 3);
      c.fillStyle = 'rgba(40,28,15,.22)';
      c.fillRect(x + 6, y + assise - 9, bl - 12, 4);
      for (let i = 0; i < 4; i += 1) {
        c.fillStyle = `rgba(${a() < 0.5 ? '60,45,30' : '230,215,185'},${0.05 + a() * 0.08})`;
        c.beginPath();
        c.arc(x + a() * bl, y + a() * assise, 3 + a() * 16, 0, 7);
        c.fill();
      }
      x += bl;
    }
    y += assise;
  }
  if (avecGrain) grain(c, x0, y0, l, h, graine, 0.35);
  c.restore();
}

/** Du chêne : fil du bois en ondulations, sens horizontal ou vertical. */
export function chene(
  c: Ctx, x: number, y: number, l: number, h: number, graine: number, base = '#3b2a1c', sens: 'h' | 'v' = 'h',
): void {
  const a = alea(graine);
  c.save();
  c.beginPath();
  c.rect(x, y, l, h);
  c.clip();
  c.fillStyle = base;
  c.fillRect(x, y, l, h);
  const long = sens === 'v' ? h : l;
  const court = sens === 'v' ? l : h;
  for (let i = 0; i < court; i += 2 + a() * 3) {
    c.strokeStyle = a() < 0.5 ? `rgba(20,12,6,${0.15 + a() * 0.25})` : `rgba(160,120,80,${0.04 + a() * 0.08})`;
    c.lineWidth = 0.6 + a() * 1.6;
    c.beginPath();
    const ph = a() * 6;
    const amp = 1 + a() * 3;
    for (let s = 0; s <= long; s += 24) {
      const o = i + Math.sin(s / 140 + ph) * amp;
      if (sens === 'v') {
        if (s === 0) c.moveTo(x + o, y + s); else c.lineTo(x + o, y + s);
      } else if (s === 0) c.moveTo(x + s, y + o); else c.lineTo(x + s, y + o);
    }
    c.stroke();
  }
  c.restore();
}

/** Le ciel de 18 h 40, fin d'été, avec le soleil bas s'il est donné. */
export function ciel(c: Ctx, x: number, y: number, l: number, h: number, soleil?: readonly [number, number, number]): void {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#6f6a8e');
  g.addColorStop(0.45, '#e39a6a');
  g.addColorStop(0.75, '#f6c27a');
  g.addColorStop(1, '#f1a35a');
  c.fillStyle = g;
  c.fillRect(x, y, l, h);
  if (soleil !== undefined) {
    const [sx, sy, r] = soleil;
    const s = c.createRadialGradient(sx, sy, 0, sx, sy, r * 5);
    s.addColorStop(0, 'rgba(255,248,220,1)');
    s.addColorStop(0.18, 'rgba(255,226,160,.9)');
    s.addColorStop(1, 'rgba(255,190,110,0)');
    c.fillStyle = s;
    c.fillRect(x, y, l, h);
  }
}

/** Le village au loin : toits à deux pans, cheminées, fenêtres déjà allumées. */
export function toits(c: Ctx, x: number, y: number, l: number, graine: number, echelle = 1): void {
  const a = alea(graine);
  c.fillStyle = '#6a5268';
  c.beginPath();
  c.moveTo(x, y + 30 * echelle);
  for (let i = x; i <= x + l; i += 30) c.lineTo(i, y + (14 + Math.sin(i / 160) * 12 + a() * 4) * echelle);
  c.lineTo(x + l, y + 400 * echelle);
  c.lineTo(x, y + 400 * echelle);
  c.fill();
  let i = x;
  const clocher = x + l * (0.25 + a() * 0.5);
  while (i < x + l) {
    const bl = (54 + a() * 80) * echelle;
    const mur = (28 + a() * 34) * echelle;
    const pente = bl * (0.28 + a() * 0.12);
    const base = y + (60 + a() * 18) * echelle;
    c.fillStyle = '#3c2c3b';
    c.fillRect(i, base - mur, bl, 400 * echelle);
    c.fillStyle = '#2f2230';
    c.beginPath();
    c.moveTo(i - 4, base - mur);
    c.lineTo(i + bl / 2, base - mur - pente);
    c.lineTo(i + bl + 4, base - mur);
    c.fill();
    if (a() < 0.45) c.fillRect(i + bl * 0.7, base - mur - pente * 0.9, 7 * echelle, pente * 0.6);
    if (a() < 0.5) {
      c.fillStyle = 'rgba(255,196,110,.85)';
      c.fillRect(i + bl * (0.2 + a() * 0.5), base - mur * 0.6, 5 * echelle, 7 * echelle);
    }
    if (Math.abs(i - clocher) < bl) {
      c.fillStyle = '#2f2230';
      c.fillRect(i + bl / 2 - 12 * echelle, base - mur - 110 * echelle, 24 * echelle, 120 * echelle);
      c.beginPath();
      c.moveTo(i + bl / 2 - 16 * echelle, base - mur - 110 * echelle);
      c.lineTo(i + bl / 2, base - mur - 170 * echelle);
      c.lineTo(i + bl / 2 + 16 * echelle, base - mur - 110 * echelle);
      c.fill();
    }
    i += bl + (a() < 0.3 ? 10 * echelle : -2);
  }
}

/** L'ouverture des abat-sons : une baie en plein cintre, lames inclinées, le ciel entre elles. */
export function abatSons(c: Ctx, x: number, y: number, l: number, h: number, soleil: readonly [number, number, number]): void {
  const baie = () => {
    c.beginPath();
    c.moveTo(x, y + h);
    c.lineTo(x, y + l / 2);
    c.arc(x + l / 2, y + l / 2, l / 2, Math.PI, 0);
    c.lineTo(x + l, y + h);
    c.closePath();
  };
  c.save();
  baie();
  c.fillStyle = '#2c2119';
  c.fill();
  c.clip();
  ciel(c, x, y, l, h, soleil);
  toits(c, x - 20, y + h - 120, l + 40, 51, Math.max(0.5, l / 340));
  for (let ly = y + 36; ly < y + h; ly += 58) {
    c.fillStyle = '#2b1f16';
    c.beginPath();
    c.moveTo(x, ly);
    c.lineTo(x + l, ly + 10);
    c.lineTo(x + l, ly + 40);
    c.lineTo(x, ly + 30);
    c.fill();
    c.fillStyle = 'rgba(255,200,130,.35)';
    c.fillRect(x, ly - 1, l, 2);
  }
  c.restore();
  c.strokeStyle = '#1d150e';
  c.lineWidth = 16;
  baie();
  c.stroke();
}

export function vignette(c: Ctx, l: number, h: number, force: number): void {
  const g = c.createRadialGradient(l * 0.5, h * 0.5, Math.min(l, h) * 0.35, l * 0.5, h * 0.5, Math.max(l, h) * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(10,6,3,${force})`);
  c.fillStyle = g;
  c.fillRect(0, 0, l, h);
}

/** Une chaleur ronde, celle qui entre par l'ouverture. */
export function chaleur(c: Ctx, x: number, y: number, r: number, force: number, l: number, h: number): void {
  const g = c.createRadialGradient(x, y, r * 0.05, x, y, r);
  g.addColorStop(0, `rgba(255,170,90,${force})`);
  g.addColorStop(1, 'rgba(255,150,80,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, l, h);
}

/**
 * Les rais du soleil couchant, en bandes obliques qui partent de l'ouverture.
 *
 * Atténués aux trois quarts sur la planche des couloirs (`masque`) : la
 * lumière y passe, on la voit traverser, mais elle ne lave jamais une
 * languette de bronze au moment où l'œil la cherche.
 */
export function rais(
  c: Ctx, ox: number, oy: number, angle: number, n: number, largeur: number,
  masque: readonly [number, number, number, number] | null,
): void {
  c.save();
  c.filter = 'blur(5px)';
  for (let i = 0; i < n; i += 1) {
    const y0 = oy + i * largeur * 1.6;
    const g = c.createLinearGradient(ox, y0, ox + Math.cos(angle) * 1900, y0 + Math.sin(angle) * 1900);
    g.addColorStop(0, 'rgba(255,214,140,.42)');
    g.addColorStop(0.5, 'rgba(255,200,120,.16)');
    g.addColorStop(1, 'rgba(255,190,110,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(ox, y0);
    c.lineTo(ox + Math.cos(angle) * 2400, y0 + Math.sin(angle) * 2400);
    c.lineTo(ox + Math.cos(angle) * 2400, y0 + Math.sin(angle) * 2400 + largeur * 1.9);
    c.lineTo(ox, y0 + largeur);
    c.fill();
  }
  c.filter = 'none';
  if (masque !== null) {
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = 'rgba(0,0,0,.75)';
    c.fillRect(masque[0], masque[1], masque[2], masque[3]);
  }
  c.restore();
}

/** Des faisceaux qui tombent d'un point haut vers le plancher (l'accueil). */
export function faisceaux(c: Ctx, cx: number, cy: number, sol: number, pieds: readonly (readonly [number, number])[]): void {
  c.save();
  c.filter = 'blur(10px)';
  pieds.forEach(([x, l], i) => {
    const g = c.createLinearGradient(cx, cy, x, sol);
    g.addColorStop(0, 'rgba(255,214,140,0)');
    g.addColorStop(0.25, 'rgba(255,214,140,.30)');
    g.addColorStop(1, 'rgba(255,196,120,.06)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(cx - 14 + i * 7, cy);
    c.lineTo(cx + 14 + i * 7, cy);
    c.lineTo(x + l / 2, sol);
    c.lineTo(x - l / 2, sol);
    c.fill();
  });
  c.restore();
}
