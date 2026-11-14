/**
 * L'horloge du clocher : cadran bleu de nuit, chiffres romains de bronze.
 *
 * À l'accueil, elle n'est pas à l'heure tant que la latence n'est pas réglée ;
 * en jeu, au même endroit, son aiguille fait le tour du morceau et la part
 * déjà jouée se dore. Les deux références sont écrites par la boucle de jeu,
 * jamais par React.
 */
import type { Ref } from 'react';

const ROMAINS = ['XII', 'III', 'VI', 'IX'];

interface Props {
  readonly aiguilleRef?: Ref<SVGGElement>;
  readonly avanceRef?: Ref<SVGPathElement>;
  /** L'angle de l'aiguille quand rien ne la fait tourner (degrés). */
  readonly angle?: number;
  readonly className?: string;
}

export function Cadran({ aiguilleRef, avanceRef, angle = 0, className = '' }: Props) {
  return (
    <svg className={`cadran ${className}`.trim()} viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="96" className="cadran__bord" />
      <circle cx="100" cy="100" r="88" className="cadran__fond" />
      <path ref={avanceRef} d="" className="cadran__avance" />
      {Array.from({ length: 12 }, (_, i) => {
        const an = (i * Math.PI) / 6;
        return (
          <line
            key={i} x1={100 + Math.cos(an) * 80} y1={100 + Math.sin(an) * 80}
            x2={100 + Math.cos(an) * 86} y2={100 + Math.sin(an) * 86}
            className="cadran__trait" strokeWidth={i % 3 ? 2 : 4}
          />
        );
      })}
      {ROMAINS.map((t, i) => {
        const an = (i * Math.PI) / 2 - Math.PI / 2;
        return (
          <text key={t} x={100 + Math.cos(an) * 66} y={100 + Math.sin(an) * 66} className="cadran__chiffre">{t}</text>
        );
      })}
      <g ref={aiguilleRef} transform={`rotate(${angle} 100 100)`}>
        <line x1="100" y1="100" x2="100" y2="24" className="cadran__aiguille" />
      </g>
      <line x1="100" y1="100" x2="138" y2="112" className="cadran__petite" transform={`rotate(${angle / 12} 100 100)`} />
      <circle cx="100" cy="100" r="6" className="cadran__moyeu" />
    </svg>
  );
}
