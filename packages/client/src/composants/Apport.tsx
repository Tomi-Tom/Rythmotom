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
 *
 * On ne la paie qu'une fois : le morceau et sa carte sont rangés, et rouvrir le
 * jeu les retrouve tels quels. Plusieurs fichiers peuvent être déposés d'un
 * coup — c'est ainsi qu'on se constitue un répertoire, pas en revenant treize
 * fois.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { place } from '../lib/bibliotheque.js';
import { importer, libelleAvancement, type Importe } from '../lib/import.js';

interface Props {
  readonly onImporte: (i: Importe) => void;
}

type Etat =
  | { readonly sorte: 'repos' }
  | { readonly sorte: 'travail'; readonly etape: string }
  | { readonly sorte: 'echec'; readonly raison: string };

/** Des octets en une unité lisible : personne ne compte en octets. */
const poids = (o: number): string =>
  (o > 1024 ** 3 ? `${(o / 1024 ** 3).toFixed(1)} Go` : `${Math.round(o / 1024 ** 2)} Mo`);

export function Apport({ onImporte }: Props) {
  const [etat, setEtat] = useState<Etat>({ sorte: 'repos' });
  const [occupe, setOccupe] = useState<{ pris: number; total: number } | null>(null);
  const champ = useRef<HTMLInputElement>(null);

  // La place prise, relue après chaque dépôt : un morceau de quatre minutes
  // pèse une dizaine de méga-octets, et mieux vaut le constater que se faire
  // refuser un fichier sans comprendre.
  useEffect(() => {
    let vivant = true;
    void place().then((p) => { if (vivant) setOccupe(p); });
    return () => { vivant = false; };
  }, [etat]);

  const choisir = useCallback(async (fichiers: readonly File[]) => {
    // Un contexte pour le seul décodage : le geste de l'utilisateur vient de
    // l'avoir autorisé, et on le referme aussitôt pour ne pas laisser une
    // seconde horloge audio traîner à côté de celle du jeu.
    const ctx = new AudioContext();
    const rates: string[] = [];

    try {
      for (const [i, fichier] of fichiers.entries()) {
        const rang = fichiers.length > 1 ? `${i + 1}/${fichiers.length} · ` : '';
        try {
          const resultat = await importer(fichier, ctx, (etape, fraction) => {
            setEtat({ sorte: 'travail', etape: `${rang}${libelleAvancement(etape, fraction)}` });
          });
          onImporte(resultat);
        } catch (e) {
          // Un fichier illisible n'arrête pas les autres : sur un dépôt de dix
          // morceaux, tout perdre à cause du troisième serait absurde.
          rates.push(`${fichier.name} — ${e instanceof Error ? e.message : 'échec'}`);
        }
      }
      setEtat(rates.length === 0
        ? { sorte: 'repos' }
        : { sorte: 'echec', raison: rates.join(' · ') });
    } finally {
      void ctx.close();
      // Le champ est vidé : sans cela, redéposer le même fichier après une
      // erreur ne déclenche aucun évènement, la valeur n'ayant pas changé.
      if (champ.current !== null) champ.current.value = '';
    }
  }, [onImporte]);

  return (
    <div className="apport">
      <label className={`apport__bouton ${etat.sorte === 'travail' ? 'apport__bouton--occupe' : ''}`}>
        <input
          ref={champ}
          type="file"
          accept="audio/*"
          multiple
          className="sr-only"
          disabled={etat.sorte === 'travail'}
          onChange={(ev) => {
            const f = [...(ev.target.files ?? [])];
            if (f.length > 0) void choisir(f);
          }}
        />
        <span className="apport__kana" lang="ja" aria-hidden="true">持込</span>
        <span>
          {etat.sorte === 'travail' ? `${etat.etape}…` : 'Choisir des fichiers'}
        </span>
      </label>

      {etat.sorte === 'echec' && <p className="apport__echec">{etat.raison}</p>}

      <p className="apport__note">
        Analysé sur votre appareil, puis rangé dessus. Le fichier n’est jamais
        envoyé nulle part, et l’analyse ne se refait pas.
        {occupe !== null && (
          <>
            {' '}
            <span className="mono">
              {poids(occupe.pris)} sur {poids(occupe.total)}
            </span>
          </>
        )}
      </p>
    </div>
  );
}
