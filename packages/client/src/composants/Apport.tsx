/**
 * Le bouton qui fait entrer un morceau à soi.
 *
 * ─── CE QU'IL RÈGLE ─────────────────────────────────────────────────────────
 *
 * Le répertoire en ligne ne contiendra jamais les morceaux des bornes
 * japonaises : ils appartiennent à Sega et à Konami, et les héberger ici serait
 * de la contrefaçon. Ce bouton fait la seule chose qui reste, et qui se trouve
 * être la bonne — il joue le fichier que vous avez déjà, sans le déplacer.
 *
 * Le fichier est lu par le navigateur, analysé dans un fil séparé, joué depuis
 * la mémoire. Il ne part sur aucun serveur, et rien dans le code ne le
 * permettrait. C'est écrit sous le bouton, parce que c'est exactement la
 * question que se pose quelqu'un à qui l'on demande un fichier.
 *
 * ─── L'ATTENTE EST DITE ÉTAPE PAR ÉTAPE ─────────────────────────────────────
 *
 * L'analyse prend quelques secondes. Une barre indéterminée pendant huit
 * secondes se lit comme un blocage ; « recherche des attaques », puis « calage
 * de la grille », se lisent comme un travail. Ce sont les vraies étapes, pas
 * une animation.
 */

import { useCallback, useRef, useState } from 'react';

import { importer, type Importe } from '../lib/import.js';

interface Props {
  readonly onImporte: (i: Importe) => void;
  /** Combien de morceaux ont déjà été apportés : sert à varier les couleurs. */
  readonly rang: number;
}

type Etat =
  | { readonly sorte: 'repos' }
  | { readonly sorte: 'travail'; readonly etape: string }
  | { readonly sorte: 'echec'; readonly raison: string };

export function Apport({ onImporte, rang }: Props) {
  const [etat, setEtat] = useState<Etat>({ sorte: 'repos' });
  const champ = useRef<HTMLInputElement>(null);

  const choisir = useCallback(async (fichier: File) => {
    setEtat({ sorte: 'travail', etape: 'ouverture' });
    // Un contexte pour le seul décodage : le geste de l'utilisateur vient de
    // l'avoir autorisé, et on le referme aussitôt pour ne pas laisser une
    // seconde horloge audio traîner à côté de celle du jeu.
    const ctx = new AudioContext();
    try {
      const resultat = await importer(fichier, ctx, rang, (etape) => {
        setEtat({ sorte: 'travail', etape });
      });
      setEtat({ sorte: 'repos' });
      onImporte(resultat);
    } catch (e) {
      setEtat({ sorte: 'echec', raison: e instanceof Error ? e.message : 'échec' });
    } finally {
      void ctx.close();
      // Le champ est vidé : sans cela, réimporter le même fichier après une
      // erreur ne déclenche aucun évènement, la valeur n'ayant pas changé.
      if (champ.current !== null) champ.current.value = '';
    }
  }, [onImporte, rang]);

  return (
    <div className="apport">
      <label className={`apport__bouton ${etat.sorte === 'travail' ? 'apport__bouton--occupe' : ''}`}>
        <input
          ref={champ}
          type="file"
          accept="audio/*"
          className="sr-only"
          disabled={etat.sorte === 'travail'}
          onChange={(ev) => {
            const f = ev.target.files?.[0];
            if (f !== undefined) void choisir(f);
          }}
        />
        <span className="apport__kana" lang="ja" aria-hidden="true">持込</span>
        <span>
          {etat.sorte === 'travail' ? `${etat.etape}…` : 'Choisir un fichier'}
        </span>
      </label>

      {etat.sorte === 'echec' && <p className="apport__echec">{etat.raison}</p>}

      <p className="apport__note">
        Analysé sur votre appareil. Le fichier n’est jamais envoyé nulle part, et
        disparaît en fermant l’onglet.
      </p>
    </div>
  );
}
