/**
 * Ce que l'écran de jeu affiche pour un verdict — traduction pure, sans DOM.
 *
 * Sortie de `Jeu.tsx` pour être testée seule : c'est le premier maillon de la
 * chaîne état → affichage, et le plus simple à isoler.
 */
import { VERDICT, type Verdict } from '@rythmotom/engine';

const LIBELLE: Readonly<Record<Verdict, string>> = {
  [VERDICT.PARFAIT]: 'PARFAIT',
  [VERDICT.BIEN]: 'BIEN',
  [VERDICT.PASSABLE]: 'PASSABLE',
  [VERDICT.MANQUEE]: 'RATÉ',
  [VERDICT.TENUE]: 'TENU',
  [VERDICT.LACHEE]: 'LÂCHÉ',
  [VERDICT.DANS_LE_VIDE]: '',
};

export const libelleDe = (v: Verdict): string => LIBELLE[v];
