/**
 * Les morceaux enregistrés.
 *
 * ─── D'OÙ ILS VIENNENT, ET POURQUOI ON PEUT LES METTRE LÀ ───────────────────
 *
 * Trois morceaux de Kevin MacLeod, sous **Creative Commons Attribution 4.0**.
 * C'est la seule façon légale d'avoir de la vraie musique dans un jeu publié :
 * ni licence commerciale à négocier, ni fichier trouvé quelque part. La
 * contrepartie de cette licence est l'attribution, et elle n'est pas une
 * formalité qu'on cache dans un fichier — le nom de l'auteur et sa licence
 * s'affichent sur l'écran de choix, sous les morceaux concernés.
 *
 * ─── RIEN DE TOUT CELA N'EST DANS LE PREMIER ÉCRAN ──────────────────────────
 *
 * Ce fichier ne contient que des **étiquettes** : un titre, un tempo, une
 * durée, une couleur. Les cartes de notes — sept cents lignes chacune — et
 * l'audio vivent dans `public/` et sont allés chercher au lancement du morceau.
 *
 * Ce n'est pas un détail d'optimisation : importer les trois cartes ajoutait
 * quatre-vingts kilo-octets au paquet servi à l'ouverture de la page, pour des
 * données dont on n'a besoin qu'une fois le morceau choisi — et le budget du
 * premier écran est le seul garde-fou contre un jeu qui met cinq secondes à
 * s'afficher sur un téléphone.
 *
 * ─── LA CARTE EST FABRIQUÉE, PAS ÉCRITE ─────────────────────────────────────
 *
 * `scripts/analyser.mjs` cherche les attaques par flux spectral, cale une
 * grille dessus, et range les notes sur les subdivisions. Une chose apprise en
 * le faisant : **le tempo déclaré peut être faux**. Le catalogue annonce 142
 * pour un morceau qui est à 143, et ce point d'écart suffit à décaler la grille
 * d'une double-croche en trente secondes.
 */

import type { Licence, NoteCarte, Piste } from '@rythmotom/engine';

const KEVIN: Licence = {
  nom: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
  auteur: 'Kevin MacLeod',
  source: 'incompetech.com',
};

/** La forme compacte du JSON : des clés d'une lettre, pour le poids. */
interface NoteBrute {
  readonly i: number;
  readonly p: number;
  readonly v: number;
  readonly f?: number;
  readonly force: number;
}

interface CarteBrute {
  readonly id: string;
  readonly tempoBpm: number;
  readonly subdivision: number;
  readonly offset: number;
  readonly duree: number;
  readonly accord: number;
  readonly notes: readonly NoteBrute[];
}

const deplier = (n: NoteBrute): NoteCarte => ({
  instant: n.i,
  pas: n.p,
  voie: n.v,
  fin: n.f ?? n.i,
  tenue: n.f !== undefined,
  force: n.force,
});

/** Une piste dont la carte n'est pas encore arrivée. */
export type Etiquette = Omit<Piste, 'notes'>;

function etiquette(
  id: string, titre: string, sousTitre: string, couleur: string,
  tempoBpm: number, duree: number, offset: number,
): Etiquette {
  return {
    id, titre, sousTitre, couleur,
    fichier: `/musique/${id}.m4a`,
    tempoBpm, subdivision: 4, offset, duree,
    licence: KEVIN,
  };
}

export const BLIPPY_TRANCE = etiquette(
  'blippy-trance', 'Blippy Trance', 'électro · 100', '#7bf2c8', 100, 120.0, 0.011,
);
export const VOXEL_REVOLUTION = etiquette(
  'voxel-revolution', 'Voxel Revolution', 'électro · 122', '#ffd166', 122, 130.6, 0.029,
);
export const VIDEO_DUNGEON_BOSS = etiquette(
  'video-dungeon-boss', 'Video Dungeon Boss', 'action · 143', '#c77dff', 143, 134.2, 0.044,
);

export const ENREGISTREMENTS: readonly Etiquette[] = [
  BLIPPY_TRANCE, VOXEL_REVOLUTION, VIDEO_DUNGEON_BOSS,
];

export const LICENCE_ENREGISTREMENTS = KEVIN;

export const etiquetteDe = (id: string): Etiquette | undefined =>
  ENREGISTREMENTS.find((p) => p.id === id);

/**
 * Va chercher la carte de notes.
 *
 * Le fichier est servi tel quel depuis `public/` : pas d'import, donc pas une
 * ligne de ces données dans le paquet du premier écran.
 */
export async function chargerCarte(e: Etiquette): Promise<Piste> {
  const reponse = await fetch(`/cartes/${e.id}.json`);
  if (!reponse.ok) throw new Error(`carte introuvable : ${e.id}`);
  const brut = (await reponse.json()) as CarteBrute;

  // Le fichier fait autorité sur le tempo, l'offset et la durée : ce sont les
  // valeurs que l'analyse a mesurées, tandis que celles de l'étiquette n'y sont
  // recopiées que pour l'affichage du menu. Réanalyser un morceau ne doit pas
  // obliger à penser à corriger un second endroit.
  return {
    ...e,
    tempoBpm: brut.tempoBpm,
    subdivision: brut.subdivision,
    offset: brut.offset,
    duree: brut.duree,
    notes: brut.notes.map(deplier),
  };
}
