/**
 * Une fenêtre du clocher : un panneau de chêne posé sur la scène.
 *
 * Registre des bandes, réglages, mise à l'heure de l'horloge : tout ce qui
 * s'ouvre par-dessus l'accueil prend cette forme. Échap la ferme, le focus y
 * entre à l'ouverture et revient d'où il venait à la fermeture.
 */
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  readonly titre: string;
  readonly onFermer: () => void;
  readonly children: ReactNode;
  readonly className?: string;
}

export function Fenetre({ titre, onFermer, children, className = '' }: Props) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  // Lue au moment de la touche : la fenêtre ne se remonte pas quand le parent
  // lui redonne une nouvelle fonction à chaque rendu.
  const fermer = useRef(onFermer);
  fermer.current = onFermer;

  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    const premier = ref.current?.querySelector<HTMLElement>('button, input, a[href], [tabindex]:not([tabindex="-1"])');
    (premier ?? ref.current)?.focus({ preventScroll: true });
    const touche = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        fermer.current();
      }
    };
    window.addEventListener('keydown', touche, true);
    return () => {
      window.removeEventListener('keydown', touche, true);
      avant?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div className="fenetre__voile" onPointerDown={(e) => { if (e.target === e.currentTarget) onFermer(); }}>
      <div
        className={`fenetre ${className}`.trim()} role="dialog" aria-modal="true" aria-labelledby={id}
        ref={ref} tabIndex={-1}
      >
        <h2 className="fenetre__titre" id={id}>{titre}</h2>
        {children}
        <p className="fenetre__pied">
          <button type="button" className="fenetre__fermer" onClick={onFermer}>
            Fermer <kbd>Échap</kbd>
          </button>
        </p>
      </div>
    </div>
  );
}
