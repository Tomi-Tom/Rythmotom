/**
 * Reconnaître un fichier apporté, et lui rendre sa carte.
 *
 * ─── LES DEUX MOITIÉS SE REJOIGNENT CHEZ LE JOUEUR ──────────────────────────
 *
 * Le serveur livre des cartes — des instants et des hauteurs, aucun son. Le
 * joueur apporte le fichier. Ni l'un ni l'autre ne suffit : c'est sur son
 * appareil, et seulement là, que le morceau devient jouable. Le fichier ne
 * monte nulle part, la musique n'est publiée nulle part.
 *
 * ─── CE QUE ÇA CHANGE, CONCRÈTEMENT ─────────────────────────────────────────
 *
 * Sans appariement, apporter un morceau coûte huit secondes d'analyse et rend
 * une carte devinée par une machine. Avec, le morceau démarre tout de suite sur
 * la carte réglée hors ligne — celle qui a coûté quinze secondes de calcul par
 * morceau et qu'on a pu vérifier.
 *
 * L'analyse à la volée reste là, et reste le cas normal : elle prend tout ce
 * que l'appariement ne reconnaît pas, c'est-à-dire presque tout ce que le monde
 * peut apporter.
 */

import { apparier, deplier, type EntreeAppariement } from '@rythmotom/engine';

import type { NoteCarte, NoteJSON } from '@rythmotom/engine';

const DOSSIER = '/appariement';

/** Ce qu'une carte livrée contient. Ni titre ni identifiant : ils viennent du fichier. */
export interface CarteAppariee {
  readonly tempoBpm: number;
  readonly subdivision: number;
  readonly offset: number;
  readonly duree: number;
  readonly notes: readonly NoteCarte[];
}

/*
 * Ce qui est livré est **plié** — `{i, p, v, f?, force}` — parce que c'est la
 * forme qui tient en quinze mégaoctets au lieu de cinquante. Le jeu, lui,
 * travaille sur la forme dépliée.
 *
 * L'oubli de cette conversion ne casse rien de visible : le morceau se charge,
 * le tempo et la durée s'affichent, et seules les notes sont silencieusement
 * absurdes — `instant` vaut `undefined`, donc tout tombe au même endroit. C'est
 * un essai en navigateur qui l'a montré, parce que les niveaux annoncés
 * sortaient à 12/12/12 là où l'index en donne trois différents.
 */
interface CarteLivree {
  readonly tempoBpm: number;
  readonly subdivision: number;
  readonly offset: number;
  readonly duree: number;
  readonly notes: readonly NoteJSON[];
}

/*
 * L'index est demandé une fois par session, et la promesse est gardée plutôt
 * que le résultat : deux fichiers déposés coup sur coup ne déclenchent alors
 * qu'une requête, même si le second part avant que le premier soit revenu.
 *
 * Un échec est gardé comme un succès vide. Réessayer à chaque dépôt, sur un
 * déploiement où le dossier n'existe pas, ne ferait que rejouer le même 404.
 */
let index: Promise<readonly EntreeAppariement[]> | undefined;

function chargerIndex(): Promise<readonly EntreeAppariement[]> {
  // L'index d'appariement n'est fabriqué que sur la machine de développement
  // (dossier ignoré par git) : en ligne, on ne le demande pas.
  if (!import.meta.env.DEV) return Promise.resolve([]);
  index ??= (async () => {
    try {
      const reponse = await fetch(`${DOSSIER}/index.json`);
      if (!reponse.ok) return [];
      const brut = (await reponse.json()) as { entrees?: readonly EntreeAppariement[] };
      return Array.isArray(brut.entrees) ? brut.entrees : [];
    } catch {
      return [];
    }
  })();
  return index;
}

/**
 * Cherche la carte du fichier apporté, s'il y en a une.
 *
 * Rend `undefined` dès que le moindre doute existe — nom inconnu, durée qui ne
 * concorde pas, carte introuvable ou abîmée. L'appelant analyse alors, ce qui
 * marche toujours : l'appariement est une **accélération**, jamais une
 * condition. C'est pour ça qu'il n'y a aucun message d'erreur ici, et qu'il ne
 * doit pas y en avoir.
 */
export async function chercherCarte(
  nomFichier: string, duree: number,
): Promise<CarteAppariee | undefined> {
  const entree = apparier(await chargerIndex(), nomFichier, duree);
  if (entree === undefined) return undefined;

  try {
    const reponse = await fetch(`${DOSSIER}/${entree.e}.json`);
    if (!reponse.ok) return undefined;
    const carte = (await reponse.json()) as CarteLivree;
    if (!Array.isArray(carte.notes) || carte.notes.length === 0) return undefined;
    return { ...carte, notes: carte.notes.map(deplier) };
  } catch {
    return undefined;
  }
}
