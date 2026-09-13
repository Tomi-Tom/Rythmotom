/**
 * Le bandeau de jeu, vidé.
 *
 * Il portait la sortie, le titre, deux crans de vitesse et le score sur une
 * seule ligne : à 390 px, tout se touchait. Il ne garde que ce qu'on lit sans
 * quitter la piste des yeux — d'où l'on sort, ce qu'on joue, et où l'on en
 * est — plus le bouton de son du cadre commun, qui a sa place en haut à
 * droite et nulle part ailleurs. Le score et les crans de vitesse sont
 * descendus dans la scène, aux deux coins bas.
 *
 * La barre de progression n'est pas décorative : sans elle, un morceau de
 * trois minutes ne dit jamais s'il est à son tiers ou à sa fin.
 *
 * Présentationnel : il ne connaît ni l'horloge audio ni l'état de la partie,
 * seulement ce qu'on lui donne. C'est ce qui le rend testable par rendu sans
 * monter un `AudioContext`.
 */
import { BoutonSon } from '@tombp/arcade';

interface Props {
  readonly titre: string;
  readonly sousTitre: string;
  /** De 0 à 1 : la part du morceau déjà jouée. */
  readonly progression: number;
  readonly onQuitter: () => void;
}

export function Bandeau({ titre, sousTitre, progression, onQuitter }: Props) {
  const part = Math.max(0, Math.min(1, progression));

  return (
    <header className="jeu__bandeau">
      <button type="button" className="jeu__sortie" onClick={onQuitter}>
        ← Quitter
      </button>

      <p className="jeu__titre">
        {titre} <span>{sousTitre}</span>
      </p>

      <div
        className="jeu__progression"
        role="progressbar"
        aria-label="Avancement du morceau"
        aria-valuenow={Math.round(part * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="jeu__progression-barre" style={{ width: `${part * 100}%` }} />
      </div>

      {/* Le son en haut à droite, jamais en bas : la règle du cadre commun,
          et le bouton pose lui-même l'amorce audio au premier geste. */}
      <BoutonSon className="jeu__son" />
    </header>
  );
}
