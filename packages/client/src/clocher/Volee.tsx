/**
 * « À toute volée ! » — la fin d'un morceau sans une fausse note.
 *
 * Le seul plein écran du jeu : la cloche du morceau balance devant le village
 * au couchant, les pigeons s'envolent, et le titre tombe. Pendant la partie,
 * les grands moments se jouent autour des couloirs ; celui-ci peut tout
 * prendre, puisqu'il n'y a plus rien à lire.
 *
 * Il **ne capte aucun clic** (`pointer-events: none` sur toute la couche) :
 * le registre de fin, posé par-dessus, reste utilisable dès la première
 * image, et Entrée rejoue sans attendre la fin du spectacle.
 *
 * En mouvement réduit, on montre directement l'état final : la cloche au
 * repos (déjà à sa place de fin, à côté du registre), le titre en place, pas
 * un pigeon.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';

import { carillon } from '../audio/bruitages.js';
import { DessinCloche } from './Cloche.js';
import { peindreVolee } from './decor.js';
import type { Geometrie } from './geometrie.js';
import { envol } from './retour.js';
import { Centre, Scene, preparer } from './Scene.js';

interface Props {
  readonly g: Geometrie;
  readonly titre: string;
  readonly total: number;
}

export function Volee({ g, titre, total }: Props) {
  const ciel = useRef<HTMLCanvasElement>(null);
  const cloche = useRef<HTMLDivElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const titreRef = useRef<HTMLHeadingElement>(null);
  const raisRef = useRef<HTMLDivElement>(null);
  const pigeons = useRef<HTMLDivElement>(null);
  const racine = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const cv = ciel.current;
    if (cv === null) return;
    const c = preparer(cv, g.largeur, g.hauteur, g.echelle * 0.5);
    if (c !== null) peindreVolee(c, g.largeur, g.hauteur);
  }, [g]);

  useEffect(() => {
    const doc = document.documentElement;
    const reduit = doc.dataset.mouvement === 'reduit';
    const palier = doc.dataset.palier ?? 'haut';
    carillon();
    const r = racine.current;
    if (reduit || r === null || typeof r.animate !== 'function') return;
    r.animate([{ opacity: 0, transform: 'scale(1.08)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
    cloche.current?.animate([
      { transform: 'rotate(-34deg)' }, { transform: 'rotate(30deg)', offset: 0.22 },
      { transform: 'rotate(-24deg)', offset: 0.44 }, { transform: 'rotate(17deg)', offset: 0.64 },
      { transform: 'rotate(-9deg)', offset: 0.82 }, { transform: 'rotate(0deg)' },
    ], { duration: 3200, easing: 'ease-in-out' });
    titreRef.current?.animate([
      { transform: 'scale(1.6) translateY(40px)', opacity: 0 },
      { transform: 'scale(.97)', opacity: 1, offset: 0.6 },
      { transform: 'scale(1)', opacity: 1 },
    ], { duration: 520, delay: 180, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    /*
     * Le registre se pose à droite au bout de quelques secondes, là où la
     * cloche balance : avant qu'il n'arrive, elle glisse vers le milieu et
     * recule d'un pas (un peu plus petite), pour que le nom gravé reste lu.
     * Le mouvement part doux et se pose avec un léger rebond.
     */
    if (g.mode === 'paysage') {
      place.current?.animate([
        { transform: 'none' },
        { transform: 'translateX(-470px) scale(.72)' },
      ], { duration: 950, delay: 2200, easing: 'cubic-bezier(.34,.9,.3,1.06)', fill: 'forwards' });
    }
    raisRef.current?.animate([{ transform: 'translateX(-80px)', opacity: 0.4 }, { transform: 'translateX(40px)', opacity: 1 }],
      { duration: 3000, easing: 'ease-out', fill: 'forwards' });
    if (pigeons.current !== null) envol(pigeons.current, palier === 'bas' ? 6 : 14, g, 'large');
    // Une seule fois, à l'arrivée : un redimensionnement ne relance pas la volée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="volee" ref={racine} aria-live="polite">
      <Scene g={g} className="scene--volee">
        <canvas ref={ciel} className="volee__ciel" style={{ width: g.largeur, height: g.hauteur }} aria-hidden="true" />
        <div className="volee__rais" ref={raisRef} aria-hidden="true" />
        <Centre g={g}>
          <div className="volee__place" ref={place} aria-hidden="true">
            <div className="volee__cloche" ref={cloche}>
              <DessinCloche graine={3} nom={titre.toUpperCase()} sous="sans une fausse note" />
            </div>
          </div>
          <div className="volee__pigeons" ref={pigeons} aria-hidden="true" />
          <h2 className="volee__titre" ref={titreRef}>À toute volée&nbsp;!</h2>
          <p className="volee__sous">{titre}, sans une fausse note&nbsp;: {total} coups sur {total}.</p>
        </Centre>
      </Scene>
    </div>
  );
}
