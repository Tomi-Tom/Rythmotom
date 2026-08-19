/**
 * Les morceaux enregistrés.
 *
 * ─── CE QU'ON PEUT PUBLIER, ET CE QU'ON NE PEUT PAS ─────────────────────────
 *
 * Un jeu de rythme appelle le répertoire des bornes japonaises — maimai,
 * beatmania, Sound Voltex. Ces morceaux appartiennent à Sega, à Konami et à
 * leurs compositeurs : les mettre en ligne serait de la contrefaçon, quel que
 * soit le contexte, et aucun détour ne change cela.
 *
 * Deux fausses portes ont été refermées en chemin, et elles méritent d'être
 * nommées parce qu'elles ont l'air praticables :
 *
 * - des albums de **speedcore japonais** circulent sur archive.org avec une
 *   étiquette CC0. Ils ont été déposés par des tiers, pas par les artistes ni
 *   par leurs labels : une licence apposée par quelqu'un qui ne détient pas les
 *   droits ne vaut rien ;
 * - un **netlabel écossais** publie tout son catalogue en CC-BY. Son *lolicore*
 *   est bâti sur des échantillons d'anime qui, eux, n'ont jamais été libérés —
 *   la licence du label ne peut pas couvrir ce qu'il ne possède pas.
 *
 * Reste ce qui est réellement libre, et il y en a. Le genre existe en dehors
 * des bornes.
 *
 * ─── LES QUATRE ORIGINES ────────────────────────────────────────────────────
 *
 * **Tricks & Traps** a publié sur OpenGameArt deux recueils explicitement
 * destinés aux jeux de rythme, en **CC0**, avec le tempo noté piste par piste.
 * C'est le socle : de la musique écrite pour cet usage exact, et sans la
 * moindre contrainte.
 *
 * **Zane Little Music**, CC0 également, pour le chiptune bondissant.
 *
 * **Pixel Nya**, publié par le netlabel *nekosounds* sous CC-BY 4.0 — chiptune
 * NES et voix **Vocaloid** (SONiKA). C'est le seul morceau chanté par un
 * synthétiseur vocal du lot, et il vient du label lui-même, pas d'un dépôt de
 * fan : la provenance est saine.
 *
 * **Kevin MacLeod**, CC-BY 4.0, pour les tempos moyens.
 *
 * Les morceaux sous CC-BY sont crédités à l'écran ; ceux en CC0 le sont aussi,
 * bien que rien ne l'exige — on ne prend pas le travail de quelqu'un sans dire
 * son nom.
 *
 * ─── RIEN DE TOUT CELA N'EST DANS LE PREMIER ÉCRAN ──────────────────────────
 *
 * Ce fichier ne contient que des **étiquettes**. Les cartes de notes et l'audio
 * vivent dans `public/` et ne sont allés chercher qu'au lancement d'un morceau.
 * Importer les neuf cartes ajouterait deux cents kilo-octets au paquet servi à
 * l'ouverture de la page, pour des données dont on n'a besoin qu'une fois le
 * choix fait.
 */

import type { Licence, NoteCarte, Piste } from '@rythmotom/engine';

const TRICKS: Licence = {
  nom: 'CC0',
  url: 'https://creativecommons.org/publicdomain/zero/1.0/',
  auteur: 'Tricks & Traps',
  source: 'opengameart.org',
};

const ZANE: Licence = {
  nom: 'CC0',
  url: 'https://creativecommons.org/publicdomain/zero/1.0/',
  auteur: 'Zane Little Music',
  source: 'opengameart.org',
};

const NEKO: Licence = {
  nom: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
  auteur: 'Pixel Nya feat. SONiKA',
  source: 'nekosounds',
};

const KEVIN: Licence = {
  nom: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
  auteur: 'Kevin MacLeod',
  source: 'incompetech.com',
};

const TEMMA: Licence = {
  nom: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
  auteur: 'Temma',
  source: 'MAD BREAKS',
};

const ROCCOW: Licence = {
  nom: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
  auteur: 'RoccoW',
  source: 'Free Music Archive',
};

const MILCH: Licence = {
  nom: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
  auteur: 'milch of source',
  source: 'ROMZ records',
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

/**
 * Une piste dont la carte n'est pas encore arrivée.
 *
 * Sauf pour un morceau **apporté par le joueur** : celui-là est analysé dans le
 * navigateur, sa carte n'existe sur aucun serveur, et elle voyage donc avec son
 * étiquette. C'est la seule dérogation, et elle évite d'avoir deux chemins de
 * chargement là où un `??` suffit.
 */
export type Etiquette = Omit<Piste, 'notes'> & { readonly carte?: Piste };

function etiquette(
  id: string, titre: string, sousTitre: string, couleur: string,
  tempoBpm: number, duree: number, licence: Licence,
): Etiquette {
  return {
    id, titre, sousTitre, couleur, licence,
    fichier: `/musique/${id}.m4a`,
    tempoBpm, subdivision: 4, offset: 0, duree,
  };
}

/*
 * L'ordre est celui du tempo : c'est la pente que le joueur descend, et elle
 * doit se lire dans la liste sans qu'on ait à comparer les chiffres.
 */
export const ENREGISTREMENTS: readonly Etiquette[] = [
  etiquette('blippy-trance', 'Blippy Trance', 'électro · 100', '#7bf2c8', 100, 120, KEVIN),
  etiquette('synesthesia', 'Synesthesia', 'chiptune · 105', '#5ce1e6', 105, 91.4, ZANE),
  etiquette('voxel-revolution', 'Voxel Revolution', 'électro · 122', '#ffd166', 122, 130.6, KEVIN),
  etiquette('smallcar', 'Old Small Car Race', 'breakcore · 128', '#9d7bff', 128, 100, MILCH),
  etiquette('pixel-nya', 'Am I a Robot?', 'vocaloid · 140', '#ff8fd0', 140, 96, NEKO),
  etiquette('video-dungeon-boss', 'Video Dungeon Boss', 'action · 143', '#c77dff', 143, 134.2, KEVIN),
  etiquette('stomper', 'Stomper', 'techno · 160', '#7cf59a', 160, 96, TRICKS),
  etiquette('dancepad', 'Dancepad Raver', 'rave · 180', '#ffe14a', 180, 95, ROCCOW),
  etiquette('glory-days', 'Glory Days', 'trance · 184', '#ffa14a', 184, 93.9, TRICKS),
  etiquette('psychic', 'Psychic', 'trance · 190', '#4ea8ff', 190, 101, TRICKS),
  etiquette('jaycore', 'Jaycore Is Forever', 'j-core · 200', '#ff2e88', 200, 100, TEMMA),
  etiquette('zen-devils', 'Zen Devils', 'hardcore · 205', '#ff3b6b', 205, 93.7, TRICKS),
];

/** Les licences à créditer, sans doublon, dans l'ordre d'apparition. */
export const LICENCES: readonly Licence[] = [...new Map(
  ENREGISTREMENTS.map((p) => [p.licence.auteur, p.licence]),
).values()];

export const etiquetteDe = (id: string): Etiquette | undefined =>
  ENREGISTREMENTS.find((p) => p.id === id);

/**
 * Va chercher la carte de notes.
 *
 * Le fichier est servi tel quel depuis `public/` : pas d'import, donc pas une
 * ligne de ces données dans le paquet du premier écran.
 */
export async function chargerCarte(e: Etiquette): Promise<Piste> {
  // Un morceau apporté porte sa carte : rien à aller chercher.
  if (e.carte !== undefined) return e.carte;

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
