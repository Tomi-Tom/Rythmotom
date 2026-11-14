/**
 * Une cloche de bronze, dessinée en SVG — pas importée.
 *
 * Joug de chêne, anses de fer, robe dorée par la lumière du couchant, coulées
 * de vert-de-gris et, quand on le lui donne, **son nom coulé dans le bronze** :
 * c'est ainsi que l'accueil présente les quatre morceaux du générateur.
 *
 * Le balancement est donné de l'extérieur (Web Animations sur l'élément
 * englobant, `transform-origin` en haut) : la cloche elle-même ne bouge pas,
 * elle n'a pas d'état.
 */
import { memo, useId } from 'react';

import { alea } from './matieres.js';

const CORPS = 'M66 50 C66 40 134 40 134 50 C138 70 138 95 140 118 C143 150 160 172 182 190 C186 194 186 200 178 201 L22 201 C14 200 14 194 18 190 C40 172 57 150 60 118 C62 95 62 70 66 50 Z';

interface Props {
  readonly graine: number;
  /** Le nom coulé dans la robe, en capitales. */
  readonly nom?: string | undefined;
  /** La ligne fine au-dessus du nom (tonalité, tempo). */
  readonly sous?: string | undefined;
}

/** Taille du nom pour qu'il tienne dans la robe, en unités du dessin. */
const tailleNom = (nom: string): number => Math.min(21, 100 / (nom.length * 0.72));

export const DessinCloche = memo(function DessinCloche({ graine, nom, sous }: Props) {
  const id = useId().replace(/:/g, '');
  const a = alea(graine);
  const patine = Array.from({ length: 9 }, (_, i) => {
    const x = 62 + a() * 76;
    const l = 30 + a() * 90;
    const w = 1.5 + a() * 4;
    return (
      <rect
        key={i} x={x.toFixed(1)} y={(54 + a() * 20).toFixed(1)} width={w.toFixed(1)} height={l.toFixed(1)}
        rx={(w / 2).toFixed(1)} fill="#6fa190" opacity={(0.1 + a() * 0.22).toFixed(2)}
      />
    );
  });
  const t = nom === undefined ? 0 : tailleNom(nom);
  return (
    <svg viewBox="0 0 200 222" aria-hidden="true" className="cloche__dessin">
      <defs>
        <linearGradient id={`b${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#3f2810" /><stop offset=".16" stopColor="#8f6229" />
          <stop offset=".3" stopColor="#f0cd88" /><stop offset=".4" stopColor="#cf9f55" />
          <stop offset=".68" stopColor="#8a5c26" /><stop offset="1" stopColor="#2e1c0a" />
        </linearGradient>
        <linearGradient id={`j${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b4c31" /><stop offset="1" stopColor="#2f2015" />
        </linearGradient>
        <radialGradient id={`h${id}`}>
          <stop offset="0" stopColor="#ffd58a" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffb860" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`c${id}`}><path d={CORPS} /></clipPath>
      </defs>
      <ellipse className="cloche__halo" cx="100" cy="120" rx="130" ry="120" fill={`url(#h${id})`} />
      <rect x="44" y="4" width="112" height="26" rx="3" fill={`url(#j${id})`} />
      <path d="M48 12 H152 M48 22 H152" stroke="#24180f" strokeWidth="1" opacity=".5" />
      <rect x="70" y="2" width="9" height="40" fill="#2a2522" />
      <rect x="121" y="2" width="9" height="40" fill="#2a2522" />
      <circle cx="40" cy="17" r="7" fill="#2a2522" />
      <circle cx="160" cy="17" r="7" fill="#2a2522" />
      <path d="M86 30 h28 v14 h-28z" fill="#6d4a20" />
      <path d={CORPS} fill={`url(#b${id})`} />
      <g clipPath={`url(#c${id})`}>
        {patine}
        <path d="M0 61 H200 M0 66 H200" stroke="#3a240d" strokeWidth="1.6" opacity=".55" />
        <path d="M0 62.2 H200 M0 67.2 H200" stroke="#ffe3a8" strokeWidth=".8" opacity=".4" />
        <path d="M0 174 H200 M0 179 H200" stroke="#3a240d" strokeWidth="1.6" opacity=".5" />
        <path d="M0 190 Q100 182 200 190" stroke="#ffe3a8" strokeWidth="2" fill="none" opacity=".35" />
        {sous !== undefined && (
          <text x="100" y="132" textAnchor="middle" className="cloche__sous" fontSize="10.5" fill="#3a240d" opacity=".85">
            {sous}
          </text>
        )}
        {nom !== undefined && (
          <>
            <text x="100" y="160" textAnchor="middle" className="cloche__nom" fontSize={t} fill="#fff4" transform="translate(.7 .9)">
              {nom}
            </text>
            <text x="100" y="160" textAnchor="middle" className="cloche__nom" fontSize={t} fill="#3a240d">
              {nom}
            </text>
          </>
        )}
      </g>
      <ellipse cx="100" cy="200" rx="79" ry="8" fill="#150c05" />
      <path d="M100 192 V204" stroke="#1d140c" strokeWidth="5" />
      <circle cx="100" cy="207" r="10" fill="#2b2016" />
      <circle cx="96.5" cy="203.5" r="3" fill="#6d5a45" opacity=".6" />
    </svg>
  );
});

/**
 * Fait balancer une cloche : élan, retour, amorti.
 *
 * En mouvement réduit, elle ne bouge pas : elle s'éclaire un instant.
 */
export function balancer(el: HTMLElement | null, amplitude: number, duree: number, reduit: boolean): void {
  if (el === null || typeof el.animate !== 'function') return;
  if (reduit) {
    el.animate([{ filter: 'brightness(1.45)' }, { filter: 'brightness(1)' }], { duration: duree * 0.5 });
    return;
  }
  el.animate([
    { transform: 'rotate(0deg)' },
    { transform: `rotate(${amplitude}deg)`, offset: 0.18 },
    { transform: `rotate(${-amplitude * 0.6}deg)`, offset: 0.45 },
    { transform: `rotate(${amplitude * 0.3}deg)`, offset: 0.72 },
    { transform: 'rotate(0deg)' },
  ], { duration: duree, easing: 'ease-out' });
}
