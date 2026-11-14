/**
 * La scène du clocher : une toile de 1920 × 1080 mise à l'échelle de l'écran,
 * et le décor cuit dessous.
 *
 * `useGeometrie` suit la taille de la fenêtre ; `Scene` pose le cadre mis à
 * l'échelle ; `Decor` cuit la cabine et les rais quand la taille change, pas
 * autrement. Les cloches sont posées par `Cloches`, aux mêmes coordonnées sur
 * tous les écrans.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';

import { useQualite } from '../lib/qualite/index.js';
import { DessinCloche } from './Cloche.js';
import { peindreCabine, peindreRais, type SorteDecor } from './decor.js';
import { geometrie, type Geometrie } from './geometrie.js';

const taille = (): [number, number] =>
  typeof window === 'undefined' ? [1920, 1080] : [window.innerWidth || 1920, window.innerHeight || 1080];

/** La géométrie de la fenêtre, recalculée quand elle change de taille. */
export function useGeometrie(): Geometrie {
  const [g, setG] = useState(() => geometrie(...taille()));
  useEffect(() => {
    let attente = 0;
    const suivre = () => {
      cancelAnimationFrame(attente);
      attente = requestAnimationFrame(() => {
        const [l, h] = taille();
        setG((avant) => {
          const apres = geometrie(l, h);
          return Math.abs(apres.largeur - avant.largeur) < 0.5 && Math.abs(apres.hauteur - avant.hauteur) < 0.5
            && apres.echelle === avant.echelle ? avant : apres;
        });
      });
    };
    window.addEventListener('resize', suivre);
    return () => {
      cancelAnimationFrame(attente);
      window.removeEventListener('resize', suivre);
    };
  }, []);
  return g;
}

/** Combien de pixels de toile par pixel d'écran : jamais plus de 2, 1 en Économie. */
export function densite(palier: string): number {
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  return Math.min(dpr, palier === 'bas' ? 1 : 2);
}

interface PropsScene {
  readonly g: Geometrie;
  readonly className?: string;
  readonly children: ReactNode;
  readonly cadreRef?: Ref<HTMLDivElement>;
}

/** Le cadre mis à l'échelle. Tout ce qu'il contient se place en unités de scène. */
export function Scene({ g, className = '', children, cadreRef }: PropsScene) {
  const style: CSSProperties = {
    width: g.largeur,
    height: g.hauteur,
    transform: `scale(${g.echelle})`,
    ['--echelle' as string]: String(g.echelle),
  };
  return (
    <div className={`scene scene--${g.mode} ${className}`.trim()}>
      <div className="scene__cadre" style={style} ref={cadreRef}>
        {children}
      </div>
    </div>
  );
}

/** Le cadre utile de 1920 × 1080 dans la scène (paysage) — ou toute la scène. */
export function Centre({ g, children, className = '' }: { g: Geometrie; children: ReactNode; className?: string }) {
  const style: CSSProperties = g.mode === 'paysage'
    ? { left: g.ox, top: g.oy, width: 1920, height: 1080 }
    : { left: 0, top: 0, width: g.largeur, height: g.hauteur };
  return <div className={`scene__centre ${className}`.trim()} style={style}>{children}</div>;
}

/** Prépare une toile à la taille de la scène et rend son contexte, mis à l'échelle. */
export function preparer(canvas: HTMLCanvasElement, l: number, h: number, resolution: number): CanvasRenderingContext2D | null {
  const pl = Math.max(1, Math.round(l * resolution));
  const ph = Math.max(1, Math.round(h * resolution));
  if (canvas.width !== pl) canvas.width = pl;
  if (canvas.height !== ph) canvas.height = ph;
  const c = canvas.getContext('2d');
  if (c === null) return null;
  c.setTransform(resolution, 0, 0, resolution, 0, 0);
  return c;
}

interface PropsDecor {
  readonly g: Geometrie;
  readonly sorte: SorteDecor;
  /** La toile des rais, que le jeu fait respirer avec la musique. */
  readonly raisRef?: Ref<HTMLCanvasElement>;
}

/** Le décor cuit : la cabine, puis les rais par-dessus. */
export function Decor({ g, sorte, raisRef }: PropsDecor) {
  const cabine = useRef<HTMLCanvasElement>(null);
  const rais = useRef<HTMLCanvasElement | null>(null);
  const { palier } = useQualite();
  const d = densite(palier);

  useLayoutEffect(() => {
    const cv = cabine.current;
    if (cv === null) return;
    // On cuit sous la résolution de l'écran : le grain est flou par nature, et
    // la cuisson d'une toile de 4K coûterait une seconde au démarrage.
    const c = preparer(cv, g.largeur, g.hauteur, g.echelle * Math.min(d, 1.5));
    if (c !== null) peindreCabine(c, g, sorte, palier !== 'bas');
    const r = rais.current;
    if (r !== null) {
      const cr = preparer(r, g.largeur, g.hauteur, g.echelle * 0.5);
      if (cr !== null) {
        cr.clearRect(0, 0, g.largeur, g.hauteur);
        peindreRais(cr, g, sorte);
      }
    }
  }, [g, sorte, palier, d]);

  const style: CSSProperties = { width: g.largeur, height: g.hauteur };
  return (
    <>
      <canvas ref={cabine} className="decor decor--cabine" style={style} aria-hidden="true" />
      <canvas
        ref={(el) => {
          rais.current = el;
          if (typeof raisRef === 'function') raisRef(el);
          else if (raisRef) (raisRef as { current: HTMLCanvasElement | null }).current = el;
        }}
        className="decor decor--rais" style={style} aria-hidden="true"
      />
    </>
  );
}

interface PropsCloches {
  readonly g: Geometrie;
  /** Les noms coulés, s'il y en a (l'accueil). */
  readonly noms?: readonly ({ nom: string; sous?: string } | undefined)[];
  readonly clochesRef?: { current: (HTMLElement | null)[] };
  readonly className?: string;
}

/** Les quatre cloches, au même endroit sur tous les écrans. */
export function Cloches({ g, noms, clochesRef, className = '' }: PropsCloches) {
  return (
    <div className={`cloches ${className}`.trim()} aria-hidden="true">
      {g.cloches.map((c, i) => (
        <div
          key={i}
          className="cloche"
          style={{ left: c.x, top: c.y, width: c.l }}
          ref={(el) => { if (clochesRef) clochesRef.current[i] = el; }}
        >
          <DessinCloche graine={40 + i} nom={noms?.[i]?.nom} sous={noms?.[i]?.sous} />
        </div>
      ))}
    </div>
  );
}
