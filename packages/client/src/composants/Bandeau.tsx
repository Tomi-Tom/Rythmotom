/**
 * Le bandeau de jeu, extrait de `Jeu.tsx`.
 *
 * Présentationnel : il ne connaît ni l'horloge audio ni l'état de la partie,
 * seulement ce qu'on lui donne. C'est ce qui le rend testable par rendu sans
 * monter un `AudioContext`.
 */
import { BoutonSon } from '@tombp/arcade';

import type { Compte } from '@rythmotom/engine';

interface Props {
  readonly titre: string;
  readonly sousTitre: string;
  readonly compte: Compte;
  readonly vitesse: number;
  readonly onQuitter: () => void;
  readonly onChangerVitesse: (pas: number) => void;
}

export function Bandeau({ titre, sousTitre, compte, vitesse, onQuitter, onChangerVitesse }: Props) {
  return (
    <header className="jeu__bandeau">
      <button type="button" className="jeu__sortie" onClick={onQuitter}>
        ← Quitter
      </button>
      <p className="jeu__titre">
        {titre} <span>{sousTitre}</span>
      </p>
      <span className="jeu__vitesse">
        <button
          type="button" className="jeu__cran"
          onClick={() => onChangerVitesse(-1)} aria-label="Ralentir le défilement"
        >
          −
        </button>
        <output className="mono">×{vitesse.toFixed(2).replace(/0$/, '')}</output>
        <button
          type="button" className="jeu__cran"
          onClick={() => onChangerVitesse(1)} aria-label="Accélérer le défilement"
        >
          +
        </button>
      </span>

      {/* Le son en haut à droite, jamais en bas : la règle du cadre commun,
          et le bouton pose lui-même l'amorce audio au premier geste. */}
      <BoutonSon className="jeu__son" />

      <p className="jeu__points">
        {compte.points.toLocaleString('fr-FR')}
        {compte.serie >= 5 && <span className="jeu__serie">×{compte.serie}</span>}
      </p>
    </header>
  );
}
