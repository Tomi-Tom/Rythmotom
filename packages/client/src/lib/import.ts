/**
 * Jouer un morceau qu'on a soi-même.
 *
 * ─── POURQUOI CETTE FONCTION EXISTE ─────────────────────────────────────────
 *
 * Le répertoire en ligne ne contiendra jamais les morceaux des bornes
 * japonaises — ils appartiennent à Sega et à Konami, et les héberger sur une
 * page publique serait de la contrefaçon, quel que soit le motif.
 *
 * Mais rien n'interdit de jouer un fichier **qu'on possède déjà**, sur sa
 * propre machine. C'est ce que fait ce module : le fichier est lu par le
 * navigateur, analysé sur place, joué depuis la mémoire. **Il n'est jamais
 * téléversé, jamais copié sur un serveur, jamais republié** — il ne quitte pas
 * l'appareil, et rien dans le code ne permettrait qu'il le fasse.
 *
 * ─── CE QUE ÇA CHANGE POUR LE JOUEUR ────────────────────────────────────────
 *
 * Le morceau **reste**. Le fichier et sa carte sont rangés dans l'IndexedDB du
 * navigateur — voir `bibliotheque.ts` — donc sur la machine du joueur et nulle
 * part ailleurs. La première version ne gardait rien, et il fallait redéposer
 * ses fichiers puis attendre l'analyse à chaque visite : personne ne se
 * constitue un répertoire à ce prix.
 */

import type { Piste } from '@rythmotom/engine';

import type { DemandeAnalyse, ReponseAnalyse } from './analyse.worker.js';
import { chercherCarte } from './appariement.js';
import { ranger, type Range } from './bibliotheque.js';
import type { Etiquette } from '../pistes/index.js';

/**
 * Le taux auquel on analyse.
 *
 * Le même que le script hors ligne, et pour la même raison : les attaques
 * vivent sous 11 kHz, et diviser le taux par deux divise le temps de calcul
 * d'autant. Le mono n'est pas une économie mais une nécessité — une attaque n'a
 * pas de côté.
 */
const TAUX_ANALYSE = 22_050;

/** Au-delà, on refuse : l'analyse prendrait plusieurs minutes et la mémoire suivrait mal. */
export const DUREE_MAX = 12 * 60;

/** Le fichier n'a pas pu être décodé : on le dit, sans le message brut du navigateur. */
export const MESSAGE_PAS_UN_SON =
  'Ce fichier n’est pas un son que ce navigateur sait lire (format inconnu, ou fichier abîmé).';

/** Le refus d'un fichier trop long, avec ses unités. */
export const refusDeDuree = (secondes: number): string =>
  `Ce fichier dure ${Math.round(secondes / 60)} minutes. Au-delà de ${DUREE_MAX / 60} minutes, `
  + 'l’analyse prendrait plusieurs minutes et pourrait manquer de mémoire.';

/** « lecture du spectre · 42 % » : l'étape, et où en est l'analyse quand on le sait. */
export function libelleAvancement(etape: string, fraction?: number): string {
  if (fraction === undefined || !Number.isFinite(fraction)) return etape;
  return `${etape} · ${Math.round(Math.max(0, Math.min(1, fraction)) * 100)} %`;
}

/**
 * Les couleurs prêtées aux morceaux importés.
 *
 * Tirée du nom du fichier et non de l'ordre d'arrivée : un morceau garde ainsi
 * sa couleur d'une visite à l'autre, ce qui compte dès lors qu'on le retrouve
 * dans un rayon.
 */
const COULEURS = ['#7cf59a', '#ffd166', '#6fd3ff', '#ff8fd0', '#c77dff', '#ff3b6b'];

export interface Progression {
  /** `fraction` : la part de l'analyse faite, de 0 à 1, quand on la connaît. */
  (etape: string, fraction?: number): void;
}

/**
 * Décode le fichier et le ramène en mono au taux d'analyse.
 *
 * Passe par un `OfflineAudioContext` d'un seul canal : le rééchantillonnage et
 * le mixage en mono sont alors faits par le navigateur, en code natif, avec les
 * règles de mixage de Web Audio. Les refaire à la main serait plus lent et
 * moins juste.
 */
async function pourAnalyse(buffer: AudioBuffer): Promise<Float64Array> {
  const cadre = new OfflineAudioContext(
    1, Math.max(1, Math.ceil(buffer.duration * TAUX_ANALYSE)), TAUX_ANALYSE,
  );
  const source = cadre.createBufferSource();
  source.buffer = buffer;
  source.connect(cadre.destination);
  source.start();
  const rendu = await cadre.startRendering();
  return Float64Array.from(rendu.getChannelData(0));
}

/** Le titre d'un fichier : son nom, débarrassé de l'extension et des tirets. */
function titreDuFichier(nom: string): string {
  const sansExtension = nom.replace(/\.[^.]+$/, '');
  return sansExtension.replace(/[_-]+/g, ' ').trim() || 'Sans titre';
}

export interface Importe {
  readonly etiquette: Etiquette;
  /** À révoquer quand on n'en veut plus : c'est de la mémoire retenue. */
  readonly url: string;
  /** L'identifiant sous lequel il est rangé, pour pouvoir le retirer. */
  readonly id: string;
}

/** Un identifiant stable : le même fichier redéposé remplace le précédent. */
function identifiantDe(fichier: File): string {
  const nom = fichier.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return `import-${nom.slice(0, 40)}-${fichier.size}`;
}

/** Une graine stable tirée de l'identifiant, pour la couleur. */
function graine(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Reconstruit une bande jouable à partir de ce qui était rangé.
 *
 * Aucune analyse : la carte a été calculée au premier dépôt et rangée avec le
 * fichier. C'est tout l'intérêt de garder les deux — au deuxième lancement, le
 * morceau démarre aussi vite qu'une bande du catalogue.
 */
export function reprendre(range: Range): Importe {
  const url = URL.createObjectURL(range.fichier);
  const carte: Piste = {
    id: range.id,
    titre: range.titre,
    sousTitre: `apporté · ${Math.round(range.tempoBpm)}`,
    fichier: url,
    couleur: range.couleur,
    licence: {
      nom: 'votre fichier',
      url: '',
      auteur: 'sur votre appareil',
      source: 'jamais téléversé',
    },
    tempoBpm: range.tempoBpm,
    subdivision: range.subdivision,
    offset: range.offset,
    duree: range.duree,
    notes: range.notes,
  };
  return { etiquette: { ...carte, carte }, url, id: range.id };
}

/**
 * Lit un fichier, l'analyse, le range, et rend une bande jouable.
 */
export async function importer(
  fichier: File, ctx: AudioContext, avancer: Progression,
): Promise<Importe> {
  avancer('décodage');
  const brut = await fichier.arrayBuffer();
  // `decodeAudioData` veut son propre tampon : on lui donne une copie, sinon
  // l'objet est détaché et l'URL de lecture ne peut plus rien lire.
  let buffer: AudioBuffer;
  try {
    buffer = await ctx.decodeAudioData(brut.slice(0));
  } catch {
    throw new Error(MESSAGE_PAS_UN_SON);
  }

  if (buffer.duration > DUREE_MAX) throw new Error(refusDeDuree(buffer.duration));

  /*
   * Avant d'analyser, demander si la carte existe déjà.
   *
   * Elle existe pour les morceaux dont la carte a été calculée hors ligne et
   * livrée avec le jeu — sans leur musique, qui est restée chez celui qui la
   * possède. Quand les deux moitiés se retrouvent, on saute tout ce qui suit :
   * le rééchantillonnage, le fil d'analyse, les huit secondes. Et la carte
   * obtenue est celle qu'on a réglée, pas celle qu'une machine devine en
   * passant.
   *
   * Le nom du fichier suffit à la reconnaître, avec la durée pour second
   * verrou. Ni l'un ni l'autre ne sort de l'appareil.
   */
  const carteAppariee = await chercherCarte(fichier.name, buffer.duration);
  const carteBrute = carteAppariee !== undefined
    ? carteAppariee
    : await analyser(buffer, avancer);

  const id = identifiantDe(fichier);
  const range: Range = {
    id,
    titre: titreDuFichier(fichier.name),
    couleur: COULEURS[graine(id) % COULEURS.length] as string,
    tempoBpm: carteBrute.tempoBpm,
    subdivision: carteBrute.subdivision,
    offset: carteBrute.offset,
    duree: carteBrute.duree,
    notes: carteBrute.notes,
    fichier,
  };

  avancer('rangement');
  // Le rangement peut échouer — navigation privée, quota atteint — et ce n'est
  // pas une raison pour perdre l'analyse qu'on vient de faire. Le morceau est
  // alors jouable jusqu'à la fermeture de l'onglet, comme avant.
  try {
    await ranger(range);
  } catch {
    // Volontairement silencieux : la place manquante s'affiche déjà sous le rayon.
  }

  // L'étiquette porte sa carte : `chargerCarte` la rendra telle quelle au lieu
  // d'aller chercher un fichier qui n'existe sur aucun serveur.
  return reprendre(range);
}

/**
 * Analyse le morceau — le cas normal, et de loin.
 *
 * L'appariement ne reconnaît que ce dont la carte a été faite ici ; tout le
 * reste passe par là, dans un fil séparé pour que l'accueil reste vivant
 * pendant les huit secondes.
 */
async function analyser(
  buffer: AudioBuffer, avancer: Progression,
): Promise<Extract<ReponseAnalyse, { sorte: 'fait' }>> {
  avancer('rééchantillonnage', 0);
  const signal = await pourAnalyse(buffer);

  return new Promise<Extract<ReponseAnalyse, { sorte: 'fait' }>>(
    (resoudre, rejeter) => {
      const ouvrier = new Worker(new URL('./analyse.worker.js', import.meta.url), {
        type: 'module',
      });
      ouvrier.onmessage = (ev: MessageEvent<ReponseAnalyse>) => {
        if (ev.data.sorte === 'avancement') { avancer(ev.data.etape, ev.data.fraction); return; }
        ouvrier.terminate();
        if (ev.data.sorte === 'echec') rejeter(new Error(ev.data.raison));
        else resoudre(ev.data);
      };
      ouvrier.onerror = () => {
        ouvrier.terminate();
        rejeter(new Error('l’analyse s’est interrompue'));
      };
      const demande: DemandeAnalyse = { signal, taux: TAUX_ANALYSE };
      // Transféré : un morceau de dix minutes fait vingt-cinq millions de
      // nombres, et les copier doublerait la mémoire pour rien.
      ouvrier.postMessage(demande, [signal.buffer]);
    },
  );
}
