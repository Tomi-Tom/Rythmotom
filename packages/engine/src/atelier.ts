/**
 * L'atelier : d'un brouillon écrit à la main à un morceau jouable.
 *
 * Il existe pour deux raisons, et la seconde est la vraie.
 *
 * La première est du confort : sans lui, chaque morceau répéterait le cadre —
 * pas par mesure, nom de piste — à chaque ligne, et une faute de recopie y
 * passerait inaperçue.
 *
 * La seconde est un garde-fou qu'aucune ligne prise isolément ne peut donner :
 * **toutes les pistes d'un morceau doivent faire le même nombre de mesures.**
 * Une basse plus courte de deux mesures que la mélodie ne casse rien à la
 * lecture — chaque ligne est valide de son côté — mais le morceau se retrouve
 * avec une fin où l'accompagnement s'est tu, et l'on croit à un problème
 * d'ordonnanceur. Le compte se fait ici, une fois, à l'import du module.
 */

import { compterPas, lireBatterie, lireNotes, PartitionIllisible } from './notation.js';
import { pasParMesure, type Morceau, type PisteNotes, type Timbre } from './partition.js';

/** Une piste telle qu'on l'écrit. */
export interface PisteEcrite {
  readonly timbre: Timbre;
  readonly volume: number;
  readonly source: string;
}

export interface Brouillon {
  readonly id: string;
  readonly titre: string;
  readonly sousTitre: string;
  readonly tempoBpm: number;
  readonly pasParTemps: number;
  readonly tempsParMesure: number;
  readonly couleur: string;
  readonly melodie: PisteEcrite;
  readonly accompagnement: readonly PisteEcrite[];
  readonly batterie: string;
}

/**
 * Assemble et vérifie.
 *
 * Lève `PartitionIllisible` — donc au chargement du module, donc à la première
 * exécution des tests — plutôt que de rendre un morceau boiteux.
 */
export function composer(b: Brouillon): Morceau {
  const parMesure = pasParMesure(b);
  const cadre = (nom: string) => ({ pasParMesure: parMesure, nom: `${b.id}/${nom}` });

  const melodie: PisteNotes = {
    timbre: b.melodie.timbre,
    volume: b.melodie.volume,
    notes: lireNotes(b.melodie.source, cadre('melodie')),
  };
  const accompagnement: PisteNotes[] = b.accompagnement.map((p, i) => ({
    timbre: p.timbre,
    volume: p.volume,
    notes: lireNotes(p.source, cadre(`accompagnement ${i + 1}`)),
  }));
  const batterie = b.batterie.trim() === ''
    ? []
    : lireBatterie(b.batterie, cadre('batterie'));

  // Le compte se fait sur les pas **écrits**, et non sur la dernière note : une
  // piste qui se tait pendant les deux dernières mesures les couvre quand même,
  // et la juger sur sa dernière note l'accuserait d'être trop courte.
  const mesures = (source: string, nom: string): number =>
    compterPas(source, cadre(nom)) / parMesure;

  const longueurs: [string, number][] = [
    ['melodie', mesures(b.melodie.source, 'melodie')],
    ...b.accompagnement.map((p, i): [string, number] =>
      [`accompagnement ${i + 1}`, mesures(p.source, `accompagnement ${i + 1}`)]),
  ];
  if (b.batterie.trim() !== '') {
    longueurs.push(['batterie', mesures(b.batterie, 'batterie')]);
  }

  const plusLongue = Math.max(...longueurs.map(([, n]) => n));
  const courtes = longueurs.filter(([, n]) => n < plusLongue);
  if (courtes.length > 0) {
    throw new PartitionIllisible(
      `${b.id} : ${courtes.map(([nom, n]) => `« ${nom} » s'arrête à la mesure ${n}`).join(', ')}, `
      + `alors que le morceau en fait ${plusLongue}`,
    );
  }

  return {
    id: b.id, titre: b.titre, sousTitre: b.sousTitre,
    tempoBpm: b.tempoBpm, pasParTemps: b.pasParTemps, tempsParMesure: b.tempsParMesure,
    melodie, accompagnement, batterie, couleur: b.couleur,
  };
}

/** Enchaîne des blocs de mesures en une ligne, barres comprises. */
export const suite = (...blocs: string[]): string => blocs.join(' | ');

/** Répète un bloc, pour ne pas recopier une phrase qui revient. */
export const fois = (n: number, bloc: string): string => suite(...Array<string>(n).fill(bloc));
