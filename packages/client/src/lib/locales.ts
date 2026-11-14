/**
 * Le répertoire personnel : les morceaux déposés dans `_AUDIO/`.
 *
 * ─── IL N'EXISTE QUE SUR LA MACHINE QUI L'A FABRIQUÉ ────────────────────────
 *
 * `scripts/cartes-locales.mjs` écrit un index et une carte par morceau dans un
 * dossier **ignoré par git**. Ce module va le chercher au démarrage : s'il n'y
 * est pas — dépôt fraîchement cloné, ou personne n'a rien déposé — la réponse
 * est 404 et le rayon reste vide. Aucune erreur, aucun message : il n'y a
 * simplement rien à montrer.
 *
 * C'est ce qui permet à ce répertoire d'exister sans jamais toucher au dépôt ni
 * à ce qui serait publié.
 */

import type { Licence } from '@rythmotom/engine';

import type { Etiquette } from '../pistes/index.js';

const INDEX = '/cartes-locales/index.json';

/** Ce que l'index contient pour chaque morceau. */
interface EntreeLocale {
  readonly id: string;
  readonly titre: string;
  readonly sousTitre: string;
  readonly fichier: string;
  readonly couleur: string;
  readonly tempoBpm: number;
  readonly duree: number;
  readonly niveaux?: readonly number[];
}

/**
 * La « licence » d'un morceau personnel.
 *
 * Il n'y en a pas, et c'est justement ce qu'il faut dire : ces fichiers sont
 * sur la machine de quelqu'un, ils ne sont pas publiés, et le jeu ne prétend
 * aucun droit dessus. La mention s'affiche comme les autres.
 */
const PERSONNEL: Licence = {
  nom: 'hors catalogue',
  url: '',
  auteur: 'votre répertoire',
  source: 'jamais publié',
};

/**
 * Va chercher le répertoire personnel.
 *
 * Rend une liste vide sur la moindre anomalie — index absent, JSON abîmé,
 * serveur qui répond une page d'erreur. Un accueil qui refuserait de s'afficher
 * parce qu'un fichier facultatif manque serait un mauvais échange.
 */
export async function chargerLocales(): Promise<Etiquette[]> {
  // Le répertoire personnel n'existe que sur la machine de développement :
  // en ligne, la requête ne ferait que rendre un 404 dans la console.
  if (!import.meta.env.DEV) return [];
  try {
    const reponse = await fetch(INDEX);
    if (!reponse.ok) return [];
    const brut = (await reponse.json()) as { morceaux?: readonly EntreeLocale[] };
    if (!Array.isArray(brut.morceaux)) return [];

    return brut.morceaux.map((m) => ({
      id: m.id,
      titre: m.titre,
      sousTitre: m.sousTitre,
      fichier: m.fichier,
      couleur: m.couleur,
      licence: PERSONNEL,
      tempoBpm: m.tempoBpm,
      subdivision: 4,
      offset: 0,
      duree: m.duree,
      // La carte vit à côté de l'index, pas dans `public/cartes/`.
      dossier: '/cartes-locales',
      niveaux: m.niveaux,
    }));
  } catch {
    return [];
  }
}

/**
 * Filtre le répertoire sur ce qu'on tape.
 *
 * À quatre cents morceaux, faire défiler ne suffit plus : le rayon ferait dix
 * mille pixels de haut, et retrouver un titre y prendrait plus longtemps que de
 * le jouer. La recherche porte sur le titre **et** sur le recueil, parce qu'on
 * cherche aussi bien « un morceau » que « ce qu'il y a dans PRiSM ».
 *
 * Insensible à la casse et aux espaces de bord ; rien d'autre, car ces titres
 * sont en japonais et toute normalisation plus ambitieuse ferait plus de mal
 * que de bien.
 */
export function filtrer(
  morceaux: readonly Etiquette[], recherche: string,
): readonly Etiquette[] {
  const q = recherche.trim().toLowerCase();
  if (q === '') return morceaux;
  return morceaux.filter(
    (m) => m.titre.toLowerCase().includes(q) || m.sousTitre.toLowerCase().includes(q),
  );
}
