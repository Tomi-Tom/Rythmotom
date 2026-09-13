/**
 * Le verdict, sur sa colonne — signature 2/8.
 *
 * Il s'écrivait centré : sur un écran de 1280 px, `PARFAIT` apparaissait à
 * cinq cents pixels de la voie qu'on venait de frapper, et l'œil devait
 * quitter la piste pour le lire. Posé au-dessus de la colonne concernée, il se
 * lit du coin de l'œil sans bouger le regard.
 *
 * L'entrée monte d'un cran de taille en quatre-vingt-dix millisecondes, la
 * sortie s'évapore vers le haut : la frappe a un poids, le verdict la suit.
 */
import { NB_VOIES } from '@rythmotom/engine';

import { LIGNE } from '../rendu/piste.js';

interface Props {
  readonly texte: string;
  readonly voie: number;
  /** Change à chaque nouvelle annonce, pour rejouer l'animation CSS. */
  readonly cle: number;
}

/** Les verdicts qui coûtent : ils sortent en ambre, comme la cicatrice. */
const RATES = new Set(['RATÉ', 'LÂCHÉ']);

export function Annonce({ texte, voie, cle }: Props) {
  if (texte === '') return null;

  const gauche = ((voie + 0.5) / NB_VOIES) * 100;
  // La hauteur vient de `LIGNE` plutôt que d'un pourcentage écrit dans le CSS :
  // la ligne de frappe bouge dans `rendu/piste.ts`, et le verdict doit la
  // suivre sans qu'on ait à se souvenir de deux endroits.
  const haut = LIGNE * 100 - 14;

  return (
    <p
      key={cle}
      className={`annonce ${RATES.has(texte) ? 'annonce--ratee' : ''}`.trim()}
      style={{ left: `${gauche}%`, top: `${haut}%` }}
    >
      {texte}
    </p>
  );
}
