/**
 * Les crédits, morceau par morceau.
 *
 * ─── CE QUE DEMANDE CC BY 4.0 ───────────────────────────────────────────────
 *
 * La section 3.a.1 de la licence demande, pour chaque œuvre réutilisée : le
 * nom de l'auteur, la licence et son lien, un lien vers l'œuvre quand c'est
 * raisonnable, **et l'indication qu'elle a été modifiée**. Ici, elle l'est
 * toujours : on n'en joue qu'un extrait, réencodé. Kevin MacLeod demande en
 * plus le titre du morceau.
 *
 * Les crédits regroupés par auteur, dans le tiroir des réglages, ne disaient
 * ni le titre, ni la source, ni l'extrait. Ce fichier les dit pour chacune des
 * bandes, et le registre et l'écran de résultat les affichent.
 *
 * Les morceaux CC0 y sont aussi : rien ne l'exige, mais on ne prend pas le
 * travail de quelqu'un sans dire son nom.
 *
 * ─── C'EST AUSSI LA PREUVE ──────────────────────────────────────────────────
 *
 * La source est la page où la licence se lit, consultée le 14 nov. 2026. Pour
 * les trois morceaux dont la provenance a été mise en doute (audit P2-12),
 * `note` dit ce qu'on y a trouvé ; le détail est dans
 * `_suivi/rapports/rythmotom-finitions.md`.
 */
import type { Licence } from '@rythmotom/engine';

import { ENREGISTREMENTS } from './index.js';

export interface Credit {
  readonly titre: string;
  readonly auteur: string;
  /** Le nom court de la source, pour l'affichage. */
  readonly ou: string;
  /** La page où l'œuvre et sa licence se lisent. */
  readonly source: string;
  readonly licence: Pick<Licence, 'nom' | 'url'>;
  /** Ce qui a été changé : toujours un extrait, réencodé. */
  readonly modification: string;
  /** Une remarque sur la provenance, quand il y a lieu. */
  readonly note?: string;
}

const CC0 = { nom: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' } as const;
const BY4 = { nom: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' } as const;

const OGA_1 = 'https://opengameart.org/content/free-rhythm-game-music-pack-1';
const OGA_2 = 'https://opengameart.org/content/free-rhythm-game-music-pack-2';
const kevin = (isrc: string) => `https://incompetech.com/music/royalty-free/index.html?isrc=${isrc}`;

type Brut = Omit<Credit, 'modification' | 'licence'> & { readonly licence?: Credit['licence'] };

/** Par identifiant de bande. Le titre est celui de l'œuvre, pas celui du menu. */
const BRUTS: Readonly<Record<string, Brut>> = {
  'space-jazz': { titre: 'Space Jazz', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN2100030') },
  'video-dungeon-crawl': { titre: 'Video Dungeon Crawl', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1200064') },
  energizing: { titre: 'Energizing', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1900040') },
  'townie-loop': { titre: 'Townie Loop', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1800003') },
  'blippy-trance': { titre: 'Blippy Trance', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1900055') },
  synesthesia: { titre: 'Synesthesia', auteur: 'Zane Little Music', ou: 'opengameart.org', source: 'https://opengameart.org/content/synesthesia', licence: CC0 },
  extended: { titre: 'Extended', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  toe: { titre: 'TOE (Theories of Everything)', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  'voxel-revolution': { titre: 'Voxel Revolution', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN2000025') },
  'starting-over': { titre: 'Starting Over', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  'lost-utopia': { titre: 'Lost Utopia', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  'flying-temple': { titre: 'Flying Temple', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  smallcar: {
    titre: 'Old Small Car Race', auteur: 'milch of source', ou: 'Free Music Archive',
    source: 'https://freemusicarchive.org/music/milch_of_source/in_beachside_ill-spot/',
    note: 'CC BY 4.0 sur Free Music Archive depuis la mise en ligne (archives de 2016) ; '
      + 'les métadonnées du fichier disent encore BY-ND 3.0. Question posée à Tom.',
  },
  ascend: { titre: 'Ascend', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  drama: { titre: 'Drama', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  'pixel-nya': {
    titre: 'Am I a Robot?', auteur: 'Pixel Nya feat. SONiKA', ou: 'nekosounds (archive.org)',
    source: 'https://archive.org/details/nya4-pixel-nya-feat-sonika-am-i-a-robot',
  },
  'video-dungeon-boss': { titre: 'Video Dungeon Boss', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1200065') },
  'the-lab': { titre: 'The Lab', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  'mental-corruption': { titre: 'Mental Corruption', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  'vessel-of-eternity': { titre: 'Vessel of Eternity', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  'logic-or-emotions': { titre: 'Logic or Emotions', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  'bow-for-me': { titre: 'Bow For Me', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  stomper: { titre: 'Stomper', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  'ripped-apart': { titre: 'Ripped Apart', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  'passing-timeline': { titre: 'Passing Timeline', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  dancepad: {
    titre: 'Dancepad Raver', auteur: 'RoccoW', ou: 'Free Music Archive',
    source: 'https://freemusicarchive.org/music/RoccoW/weeklybeats-2026/dancepad-raver/',
    note: 'CC BY 4.0 sur Free Music Archive, mais CC BY-SA 4.0 sur weeklybeats.com '
      + '(roccow/music/dancepad-raver), les deux au nom de l’artiste. Question posée à Tom.',
  },
  'glory-days': { titre: 'Glory Days', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  'celebration-and-fear': { titre: 'Celebration and Fear', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  psychic: { titre: 'Psychic', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_1, licence: CC0 },
  'whats-cooking': { titre: 'What’s Cooking?', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  jaycore: {
    titre: 'Jaycore Is Forever', auteur: 'Temma', ou: 'MAD BREAKS, Bandcamp',
    source: 'https://madbreaks.bandcamp.com/album/tek-sonata',
    note: 'CC BY 4.0 affichée par le label sur l’album (Bandcamp) ; la copie archive.org '
      + 'a été déposée par un tiers, avec la même licence.',
  },
  'zen-devils': { titre: 'Zen Devils', auteur: 'Tricks & Traps', ou: 'opengameart.org', source: OGA_2, licence: CC0 },
  'summon-the-rawk': { titre: 'Summon the Rawk', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1200050') },
  'rollin-at-5': { titre: 'Rollin at 5', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1400029') },
  'mega-hyper-ultrastorm': { titre: 'Mega Hyper Ultrastorm', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1700003') },
  'happy-game-show': { titre: 'Happy Happy Game Show', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1600006') },
  pixelland: { titre: 'Pixelland', auteur: 'Kevin MacLeod', ou: 'incompetech.com', source: kevin('USUAN1500076') },
};

/** Les crédits complets : licence par défaut CC BY 4.0, extrait pris sur l'étiquette. */
export const CREDITS: Readonly<Record<string, Credit>> = Object.fromEntries(
  ENREGISTREMENTS.flatMap((p) => {
    const b = BRUTS[p.id];
    if (b === undefined) return [];
    const credit: Credit = {
      ...b,
      licence: b.licence ?? BY4,
      modification: `extrait de ${Math.round(p.duree)} s, réencodé`,
    };
    return [[p.id, credit] as const];
  }),
);

export const creditDe = (id: string): Credit | undefined => CREDITS[id];

/** La mention d'une ligne : « Titre », Auteur (source) · licence · extrait. */
export const mentionDe = (c: Credit): string =>
  `« ${c.titre} », ${c.auteur} (${c.ou}) · ${c.licence.nom} · ${c.modification}`;
