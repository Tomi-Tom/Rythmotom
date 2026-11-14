import { describe, expect, it } from 'vitest';

import { creerHorlogeLissee, type SourceAudio } from './horloge.js';

/**
 * Un faux contexte audio : l'heure vraie avance avec l'écran, mais
 * `currentTime` n'est publié que par blocs de 512 échantillons à 48 kHz.
 */
function banc(options: { sortie?: boolean; latence?: number; derive?: number } = {}) {
  const bloc = 512 / 48_000;
  const latence = options.latence ?? 0.02;
  const derive = options.derive ?? 0;
  let ecran = 1000; // ms, l'heure de l'écran
  let etat = 'running';
  let vraie = 0.5; // s, l'heure audio continue
  const ctx: SourceAudio & { state: string } = {
    get currentTime() { return Math.floor(vraie / bloc) * bloc; },
    get state() { return etat; },
    set state(s: string) { etat = s; },
    ...(options.sortie === true
      ? {
        // L'horodatage de sortie est pris au dernier bloc publié, avec l'heure
        // écran de ce moment-là, et décrit le son qui sort (plus tôt).
        getOutputTimestamp: () => {
          const publie = Math.floor(vraie / bloc) * bloc;
          return { contextTime: publie - latence, performanceTime: ecran - (vraie - publie) * 1000 };
        },
      }
      : {}),
  };
  return {
    ctx,
    maintenant: () => ecran,
    avancer(ms: number) {
      ecran += ms;
      if (etat === 'running') vraie += (ms / 1000) * (1 + derive);
    },
    vraie: () => vraie,
  };
}

function rejouer(b: ReturnType<typeof banc>, images: number, pas = 1000 / 60) {
  const h = creerHorlogeLissee(b.ctx, b.maintenant);
  const lus: number[] = [];
  const ecarts: number[] = [];
  for (let i = 0; i < images; i += 1) {
    b.avancer(pas);
    const t = h.lire();
    lus.push(t);
    ecarts.push(t - b.vraie());
  }
  return { h, lus, ecarts };
}

/** Écart type des pas d'une image à l'autre, en ms : l'à-coup. */
function acoup(lus: readonly number[]): number {
  const pas: number[] = [];
  for (let i = 1; i < lus.length; i += 1) pas.push(((lus[i] as number) - (lus[i - 1] as number)) * 1000);
  const m = pas.reduce((a, b) => a + b, 0) / pas.length;
  return Math.sqrt(pas.reduce((a, b) => a + (b - m) ** 2, 0) / pas.length);
}

describe('creerHorlogeLissee — l’heure du dessin', () => {
  it('currentTime brut avance par paliers : c’est ce qu’il faut lisser', () => {
    const b = banc();
    const brut: number[] = [];
    for (let i = 0; i < 300; i += 1) { b.avancer(1000 / 60); brut.push(b.ctx.currentTime); }
    expect(acoup(brut)).toBeGreaterThan(3);
  });

  it('sans horodatage de sortie : strictement croissante, à-coup sous 1 ms', () => {
    const { lus, ecarts } = rejouer(banc(), 600);
    for (let i = 1; i < lus.length; i += 1) expect(lus[i]).toBeGreaterThan(lus[i - 1] as number);
    expect(acoup(lus.slice(60))).toBeLessThan(1);
    // La moyenne des paliers est un demi-bloc en retard ; l'écart reste borné.
    for (const e of ecarts.slice(60)) expect(Math.abs(e)).toBeLessThan(0.011);
  });

  it('avec getOutputTimestamp : colle à l’heure vraie à moins d’une milliseconde', () => {
    const { lus, ecarts } = rejouer(banc({ sortie: true }), 600);
    for (let i = 1; i < lus.length; i += 1) expect(lus[i]).toBeGreaterThan(lus[i - 1] as number);
    expect(acoup(lus.slice(120))).toBeLessThan(0.5);
    // Référentiel de currentTime : en moyenne un demi-bloc derrière l'heure vraie.
    const moyenne = ecarts.slice(300).reduce((a, b) => a + b, 0) / 300;
    for (const e of ecarts.slice(300)) expect(Math.abs(e - moyenne)).toBeLessThan(0.001);
    expect(Math.abs(moyenne + 512 / 48_000 / 2)).toBeLessThan(0.002);
  });

  it('rattrape la dérive entre l’horloge audio et celle de l’écran', () => {
    const { ecarts } = rejouer(banc({ derive: -0.0015 }), 3600);
    expect(Math.abs(ecarts.at(-1) as number)).toBeLessThan(0.011);
  });

  it('s’arrête quand le contexte est suspendu, et repart sans reculer', () => {
    const b = banc({ sortie: true });
    const h = creerHorlogeLissee(b.ctx, b.maintenant);
    for (let i = 0; i < 120; i += 1) { b.avancer(16.7); h.lire(); }
    b.ctx.state = 'suspended';
    const gele = h.lire();
    for (let i = 0; i < 120; i += 1) { b.avancer(16.7); expect(h.lire()).toBeCloseTo(gele, 2); }
    b.ctx.state = 'running';
    let avant = h.lire();
    for (let i = 0; i < 120; i += 1) {
      b.avancer(16.7);
      const t = h.lire();
      expect(t).toBeGreaterThanOrEqual(avant);
      avant = t;
    }
    expect(Math.abs(avant - b.vraie())).toBeLessThan(0.011);
  });

  it('suit des images irrégulières sans saut', () => {
    const b = banc({ sortie: true });
    const h = creerHorlogeLissee(b.ctx, b.maintenant);
    const pas = [16.7, 16.7, 33.4, 16.7, 8, 25, 16.7];
    let avant = h.lire();
    for (let i = 0; i < 700; i += 1) {
      b.avancer(pas[i % pas.length] as number);
      const t = h.lire();
      expect(t).toBeGreaterThan(avant);
      avant = t;
    }
  });
});
