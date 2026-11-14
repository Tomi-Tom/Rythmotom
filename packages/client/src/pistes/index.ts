/**
 * Les morceaux enregistrés.
 *
 * ─── CE QU'ON PEUT PUBLIER, ET CE QU'ON NE PEUT PAS ─────────────────────────
 *
 * Un jeu de rythme appelle le répertoire des bornes japonaises — maimai,
 * CHUNITHM, beatmania, Sound Voltex. Ces morceaux appartiennent à Sega, à
 * Konami et à leurs compositeurs : les mettre en ligne serait de la
 * contrefaçon, quel que soit le contexte, et aucun détour ne change cela. Le
 * caractère personnel du projet n'y change rien non plus — cette page est
 * publique, donc l'y héberger, c'est la redistribuer.
 *
 * **Un joueur qui veut jouer ces morceaux-là le peut** : le rayon « 持ち込み »
 * de l'accueil analyse un fichier sur son propre appareil, sans jamais
 * l'envoyer nulle part. C'est la seule forme qui soit à la fois utile et
 * licite, et elle est meilleure que ce qu'on aurait obtenu en trichant.
 *
 * Trois fausses portes ont été refermées en chemin, et elles méritent d'être
 * nommées parce qu'elles ont l'air praticables :
 *
 * - des albums de **speedcore japonais** circulent sur archive.org avec une
 *   étiquette CC0. Ils ont été déposés par des tiers, pas par les artistes ni
 *   par leurs labels : une licence apposée par quelqu'un qui ne détient pas les
 *   droits ne vaut rien ;
 * - un **netlabel écossais** publie tout son catalogue en CC-BY. Son *lolicore*
 *   est bâti sur des échantillons d'anime qui, eux, n'ont jamais été libérés —
 *   la licence du label ne peut pas couvrir ce qu'il ne possède pas ;
 * - les grands netlabels japonais du genre — Maltine, Bunkai-Kei — publient en
 *   **CC-BY-NC**. La clause non commerciale rend l'usage incertain dès qu'un
 *   site porte un nom de domaine, et l'incertitude ne se met pas en ligne.
 *
 * Reste ce qui est réellement libre, et il y en a beaucoup plus qu'il n'y
 * paraît. Le genre existe en dehors des bornes.
 *
 * ─── LE SOCLE : DEUX RECUEILS ÉCRITS POUR CET USAGE ─────────────────────────
 *
 * **Tricks & Traps** a publié sur OpenGameArt deux albums de dix morceaux —
 * *Cutting Edge* et *Different Reality* — explicitement destinés aux jeux de
 * rythme, en **CC0**, avec le tempo noté piste par piste. Vingt morceaux écrits
 * pour exactement ce qu'on en fait, sans la moindre contrainte, du techno à 120
 * au hardcore à 205. C'est le socle du répertoire, et il l'est devenu pour une
 * raison simple : chercher ailleurs revenait chaque fois à peser une licence
 * douteuse, alors que celle-ci ne demande rien.
 *
 * ─── ET LE RESTE ────────────────────────────────────────────────────────────
 *
 * **Zane Little Music**, CC0 également, pour le chiptune bondissant.
 *
 * **Pixel Nya**, publié par le netlabel *nekosounds* sous CC-BY 4.0 — chiptune
 * NES et voix **Vocaloid** (SONiKA). C'est le seul morceau chanté par un
 * synthétiseur vocal du lot, et il vient du label lui-même, pas d'un dépôt de
 * fan : la provenance est saine.
 *
 * **Kevin MacLeod**, CC-BY 4.0, pour les tempos moyens. **RoccoW**, **Temma**
 * et **milch of source**, CC-BY 4.0, pour la rave, le j-core et le breakcore.
 *
 * Les morceaux sous CC-BY sont crédités à l'écran ; ceux en CC0 le sont aussi,
 * bien que rien ne l'exige — on ne prend pas le travail de quelqu'un sans dire
 * son nom.
 *
 * ─── LES EXTRAITS ───────────────────────────────────────────────────────────
 *
 * Les originaux durent trois à quatre minutes ; on en joue cent secondes,
 * découpées par `scripts/extraire.mjs` sur une frontière de huit mesures. Ce
 * n'est pas une contrainte de poids mais de jeu : au-delà de deux minutes, la
 * main fatigue avant la fin, et une erreur à la troisième minute coûte tout le
 * travail des deux premières.
 *
 * ─── RIEN DE TOUT CELA N'EST DANS LE PREMIER ÉCRAN ──────────────────────────
 *
 * Ce fichier ne contient que des **étiquettes**. Les cartes de notes et l'audio
 * vivent dans `public/` et ne sont allés chercher qu'au lancement d'un morceau.
 * Importer les vingt-huit cartes ajouterait six cents kilo-octets au paquet
 * servi à l'ouverture de la page, pour des données dont on n'a besoin qu'une
 * fois le choix fait. */

import { NB_VOIES, lireCarteJSON, type Licence, type Piste } from '@rythmotom/engine';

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
  // La licence se lit sur Free Music Archive ; ROMZ records n'a publié que
  // l'album d'origine (2005), sans licence libre connue.
  source: 'Free Music Archive',
};

/**
 * Une piste dont la carte n'est pas encore arrivée.
 *
 * Sauf pour un morceau **apporté par le joueur** : celui-là est analysé dans le
 * navigateur, sa carte n'existe sur aucun serveur, et elle voyage donc avec son
 * étiquette. C'est la seule dérogation, et elle évite d'avoir deux chemins de
 * chargement là où un `??` suffit.
 */
export type Etiquette = Omit<Piste, 'notes'> & {
  readonly carte?: Piste;
  /**
   * Où trouver la carte, quand ce n'est pas `/cartes`.
   *
   * Le répertoire personnel range les siennes dans un dossier ignoré par git :
   * même chargement, même format, autre adresse.
   */
  readonly dossier?: string;
  /**
   * Les niveaux, quand ils ne sont pas dans la table du catalogue.
   *
   * Dans l'ordre de `DIFFICULTES`. Le répertoire personnel les apporte avec
   * lui : sa table ne peut pas être compilée dans le paquet, puisqu'il n'existe
   * que sur la machine qui l'a fabriqué.
   */
  readonly niveaux?: readonly number[];
};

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
  etiquette('space-jazz', 'Space Jazz', 'électro · 89', '#6f8fff', 89, 100, KEVIN),
  etiquette('video-dungeon-crawl', 'Video Dungeon Crawl', 'électro · 90', '#8ee6c8', 90, 100, KEVIN),
  etiquette('energizing', 'Energizing', 'électro · 90', '#ffc46b', 90, 100, KEVIN),
  etiquette('townie-loop', 'Townie Loop', 'électro · 90', '#b6ff7a', 90, 100, KEVIN),
  etiquette('blippy-trance', 'Blippy Trance', 'électro · 100', '#7bf2c8', 100, 120, KEVIN),
  etiquette('synesthesia', 'Synesthesia', 'chiptune · 105', '#5ce1e6', 105, 91.4, ZANE),
  etiquette('extended', 'Extended', 'techno · 120', '#6ee7ff', 120, 100, TRICKS),
  etiquette('toe', 'TOE', 'techno · 120', '#8ab4ff', 120, 100, TRICKS),
  etiquette('voxel-revolution', 'Voxel Revolution', 'électro · 122', '#ffd166', 122, 130, KEVIN),
  etiquette('starting-over', 'Starting Over', 'house · 124', '#b0f0a0', 124, 100, TRICKS),
  etiquette('lost-utopia', 'Lost Utopia', 'house · 127', '#ffd9a0', 127, 100, TRICKS),
  etiquette('flying-temple', 'Flying Temple', 'techno · 128', '#a0ffe0', 128, 100, TRICKS),
  etiquette('smallcar', 'Old Small Car Race', 'breakcore · 128', '#9d7bff', 128, 100, MILCH),
  etiquette('ascend', 'Ascend', 'trance · 130', '#ffb347', 130, 100, TRICKS),
  etiquette('drama', 'Drama', 'psytrance · 130', '#d98cff', 130, 100, TRICKS),
  etiquette('pixel-nya', 'Am I a Robot?', 'vocaloid · 140', '#ff8fd0', 140, 96, NEKO),
  etiquette('video-dungeon-boss', 'Video Dungeon Boss', 'action · 143', '#c77dff', 143, 134, KEVIN),
  etiquette('the-lab', 'The Lab', 'techno · 144', '#f4a261', 144, 100, TRICKS),
  etiquette('mental-corruption', 'Mental Corruption', 'psytrance · 150', '#b388ff', 150, 100, TRICKS),
  etiquette('vessel-of-eternity', 'Vessel of Eternity', 'trance · 150', '#7ad7ff', 150, 98.7, TRICKS),
  etiquette('logic-or-emotions', 'Logic or Emotions', 'psytrance · 151', '#ff9f9f', 151, 100, TRICKS),
  etiquette('bow-for-me', 'Bow For Me', 'drum & bass · 157', '#5ce6a0', 157, 100, TRICKS),
  etiquette('stomper', 'Stomper', 'techno · 160', '#7cf59a', 160, 96, TRICKS),
  etiquette('ripped-apart', 'Ripped Apart', 'hardcore · 174', '#ff6b3d', 174, 100, TRICKS),
  etiquette('passing-timeline', 'Passing Timeline', 'drum & bass · 176', '#4fd1c5', 176, 100, TRICKS),
  etiquette('dancepad', 'Dancepad Raver', 'rave · 180', '#ffe14a', 180, 95, ROCCOW),
  etiquette('glory-days', 'Glory Days', 'trance · 184', '#ffa14a', 184, 93.9, TRICKS),
  etiquette('celebration-and-fear', 'Celebration and Fear', 'hardcore · 190', '#ffcb47', 190, 100, TRICKS),
  etiquette('psychic', 'Psychic', 'trance · 190', '#4ea8ff', 190, 101, TRICKS),
  etiquette('whats-cooking', 'What’s Cooking?', 'speedcore · 190', '#ff5ea8', 190, 100, TRICKS),
  etiquette('jaycore', 'Jaycore Is Forever', 'j-core · 200', '#ff2e88', 200, 100, TEMMA),
  etiquette('zen-devils', 'Zen Devils', 'hardcore · 205', '#ff3b6b', 205, 93.7, TRICKS),
  etiquette('summon-the-rawk', 'Summon the Rawk', 'rock · 209', '#ff7a5e', 209, 100, KEVIN),
  etiquette('rollin-at-5', 'Rollin at 5', 'électro · 210', '#7ae0ff', 210, 100, KEVIN),
  etiquette('mega-hyper-ultrastorm', 'Mega Hyper Ultrastorm', 'électro · 220', '#ff4de0', 220, 100, KEVIN),
  etiquette('happy-game-show', 'Happy Happy Game Show', 'swing · 230', '#ffe98a', 230, 100, KEVIN),
  etiquette('pixelland', 'Pixelland', 'chiptune · 230', '#5effc6', 230, 100, KEVIN),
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

  const reponse = await fetch(`${e.dossier ?? '/cartes'}/${e.id}.json`);
  if (!reponse.ok) throw new Error(`carte introuvable : ${e.id}`);
  const lue = lireCarteJSON(await reponse.json(), NB_VOIES);

  // Le fichier fait autorité sur le tempo, l'offset et la durée : ce sont les
  // valeurs que l'analyse a mesurées, tandis que celles de l'étiquette n'y sont
  // recopiées que pour l'affichage du menu. Réanalyser un morceau ne doit pas
  // obliger à penser à corriger un second endroit.
  return {
    ...e,
    tempoBpm: lue.tempoBpm,
    subdivision: lue.subdivision,
    offset: lue.offset,
    duree: lue.duree,
    ecrite: lue.ecrite,
    notes: lue.notes,
  };
}
