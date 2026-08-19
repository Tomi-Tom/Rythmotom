/**
 * Les morceaux que le joueur a apportés, gardés d'une visite à l'autre.
 *
 * ─── POURQUOI ILS DOIVENT RESTER ────────────────────────────────────────────
 *
 * La première version de l'import ne rangeait rien : le morceau vivait le temps
 * de l'onglet. C'était défendable en principe — on ne voulait pas faire de ce
 * jeu une bibliothèque musicale — et intenable en pratique. Il fallait
 * redéposer ses fichiers à chaque visite, et attendre l'analyse à chaque fois.
 * Personne ne se constitue un répertoire à ce prix, donc la fonction ne servait
 * qu'à essayer un morceau une fois.
 *
 * ─── CE QU'ON RANGE, ET OÙ ──────────────────────────────────────────────────
 *
 * Le fichier **et** sa carte, dans l'IndexedDB du navigateur — c'est-à-dire sur
 * la machine du joueur, dans l'espace de ce seul site. Rien ne part sur un
 * serveur, ici pas plus qu'avant : ce module ne connaît aucune adresse.
 *
 * Ranger la carte avec le fichier est ce qui rend la chose agréable : au
 * deuxième lancement, le morceau démarre **sans analyse**, comme les bandes du
 * catalogue. On ne paie les huit secondes qu'une fois.
 */

import type { NoteCarte } from '@rythmotom/engine';

const BASE = 'rythmotom';
const MAGASIN = 'morceaux';
const VERSION = 1;

/** Un morceau rangé : sa carte, et le fichier tel qu'il a été déposé. */
export interface Range {
  readonly id: string;
  readonly titre: string;
  readonly couleur: string;
  readonly tempoBpm: number;
  readonly subdivision: number;
  readonly offset: number;
  readonly duree: number;
  readonly notes: readonly NoteCarte[];
  readonly fichier: Blob;
}

/** Enveloppe une requête IndexedDB dans une promesse. */
const attendre = <T>(requete: IDBRequest<T>): Promise<T> =>
  new Promise((resoudre, rejeter) => {
    requete.onsuccess = () => resoudre(requete.result);
    requete.onerror = () => rejeter(requete.error ?? new Error('IndexedDB'));
  });

let base: Promise<IDBDatabase> | null = null;

function ouvrir(): Promise<IDBDatabase> {
  if (base !== null) return base;
  base = new Promise((resoudre, rejeter) => {
    const demande = indexedDB.open(BASE, VERSION);
    demande.onupgradeneeded = () => {
      if (!demande.result.objectStoreNames.contains(MAGASIN)) {
        demande.result.createObjectStore(MAGASIN, { keyPath: 'id' });
      }
    };
    demande.onsuccess = () => resoudre(demande.result);
    demande.onerror = () => rejeter(demande.error ?? new Error('IndexedDB indisponible'));
  });
  return base;
}

/**
 * Tout ce qui est rangé, par ordre alphabétique.
 *
 * ─── PAS PAR DATE D'AJOUT ───────────────────────────────────────────────────
 *
 * Le premier jet horodatait chaque rangement, ce que `check:horloge` a refusé —
 * et il avait raison : la règle de ce dépôt est que le temps vient du son, et
 * une exception « mais celui-là ne sert pas au jeu » l'aurait usée pour rien.
 * Le tri par titre supprime le besoin au lieu de le contourner, et il se trouve
 * qu'on retrouve mieux un morceau par son nom que par l'ordre où on l'a déposé.
 *
 * Rend une liste vide plutôt que d'échouer : un navigateur en navigation privée
 * refuse parfois IndexedDB, et l'on préfère un rayon vide à un écran d'accueil
 * qui ne s'affiche pas.
 */
export async function lister(): Promise<Range[]> {
  try {
    const bd = await ouvrir();
    const tout = await attendre<Range[]>(
      bd.transaction(MAGASIN, 'readonly').objectStore(MAGASIN).getAll() as IDBRequest<Range[]>,
    );
    return tout.sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
  } catch {
    return [];
  }
}

export async function ranger(morceau: Range): Promise<void> {
  const bd = await ouvrir();
  const t = bd.transaction(MAGASIN, 'readwrite');
  await attendre(t.objectStore(MAGASIN).put(morceau));
}

export async function retirer(id: string): Promise<void> {
  const bd = await ouvrir();
  const t = bd.transaction(MAGASIN, 'readwrite');
  await attendre(t.objectStore(MAGASIN).delete(id));
}

/**
 * Ce que la bibliothèque occupe, et ce que le navigateur accorde.
 *
 * Affiché sous le rayon : un morceau de quatre minutes pèse une dizaine de
 * méga-octets, et l'on doit pouvoir constater où l'on en est avant de se faire
 * refuser un dépôt sans comprendre pourquoi.
 */
export async function place(): Promise<{ pris: number; total: number } | null> {
  if (navigator.storage?.estimate === undefined) return null;
  try {
    const { usage, quota } = await navigator.storage.estimate();
    if (usage === undefined || quota === undefined) return null;
    return { pris: usage, total: quota };
  } catch {
    return null;
  }
}
