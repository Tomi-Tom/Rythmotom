/**
 * La série, en organe — signature 3/8.
 *
 * Elle s'affichait `×104` en gris de douze pixels, collée au score : le seul
 * chiffre du jeu qui raconte quelque chose — je n'ai rien manqué depuis cent
 * quatre notes — était aussi le moins visible de l'écran.
 *
 * Elle prend un cran de taille et de couleur tous les dix, comme le
 * multiplicateur de points qu'elle commande (`SERIE_PAR_CRAN`), et elle **se
 * brise** quand elle casse : le chiffre tombe et s'efface, ce qui coûte moins
 * cher qu'un message et se comprend sans lire.
 *
 * Sous cinq, elle ne s'affiche pas. Une série de deux n'est pas une série,
 * c'est le hasard.
 */
import { useEffect, useRef } from 'react';

import { SERIE_PAR_CRAN, type Compte } from '@rythmotom/engine';

/** En dessous, ce n'est pas encore une série. */
const SEUIL_AFFICHAGE = 5;
/** Quatre crans : au-delà, la taille mangerait la piste. */
const CRAN_MAX = 4;

interface Props {
  readonly compte: Compte;
}

export function Serie({ compte }: Props) {
  /*
   * La série du rendu précédent.
   *
   * Elle est posée dans un effet, donc elle vaut encore l'ancienne valeur
   * pendant le rendu où la série tombe à zéro : c'est exactement ce qu'il
   * faut pour afficher le chiffre qu'on vient de perdre.
   */
  const precedente = useRef(0);
  useEffect(() => {
    precedente.current = compte.serie;
  }, [compte.serie]);

  const casse = compte.serie === 0 && precedente.current >= SEUIL_AFFICHAGE;
  const valeur = casse ? precedente.current : compte.serie;

  if (valeur < SEUIL_AFFICHAGE) return null;

  const cran = Math.min(CRAN_MAX, Math.floor(valeur / SERIE_PAR_CRAN));

  return (
    <p
      // La clé relance l'animation à chaque cran gagné, et la cassure a la
      // sienne : sans elle, le chiffre changerait sans bouger.
      key={casse ? `casse-${valeur}` : valeur}
      className={`serie serie--cran-${cran} ${casse ? 'serie--casse' : ''}`.trim()}
    >
      {valeur}
    </p>
  );
}
