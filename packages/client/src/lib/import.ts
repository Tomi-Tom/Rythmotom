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
 * Le morceau importé vit le temps de la session. On ne le range pas : garder
 * une copie du fichier dans le navigateur reviendrait à en faire une
 * bibliothèque, avec les questions que cela pose, pour épargner un glisser-
 * déposer.
 */

import type { Piste } from '@rythmotom/engine';

import type { DemandeAnalyse, ReponseAnalyse } from './analyse.worker.js';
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

/** Au-delà, on refuse : l'analyse prendrait une minute et la mémoire suivrait mal. */
export const DUREE_MAX = 12 * 60;

/** Les couleurs prêtées aux morceaux importés, à tour de rôle. */
const COULEURS = ['#7cf59a', '#ffd166', '#6fd3ff', '#ff8fd0', '#c77dff', '#ff3b6b'];

export interface Progression {
  (etape: string): void;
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
}

/**
 * Lit un fichier, l'analyse, et rend une bande jouable.
 *
 * `rang` sert seulement à donner une couleur différente à chaque import de la
 * session.
 */
export async function importer(
  fichier: File, ctx: AudioContext, rang: number, avancer: Progression,
): Promise<Importe> {
  avancer('décodage');
  const brut = await fichier.arrayBuffer();
  // `decodeAudioData` veut son propre tampon : on lui donne une copie, sinon
  // l'objet est détaché et l'URL de lecture ne peut plus rien lire.
  const buffer = await ctx.decodeAudioData(brut.slice(0));

  if (buffer.duration > DUREE_MAX) {
    throw new Error(
      `Ce fichier dure ${Math.round(buffer.duration / 60)} minutes. `
      + `Au-delà de ${DUREE_MAX / 60}, l'analyse devient plus longue que le morceau.`,
    );
  }

  avancer('rééchantillonnage');
  const signal = await pourAnalyse(buffer);

  const carteBrute = await new Promise<Extract<ReponseAnalyse, { sorte: 'fait' }>>(
    (resoudre, rejeter) => {
      const ouvrier = new Worker(new URL('./analyse.worker.js', import.meta.url), {
        type: 'module',
      });
      ouvrier.onmessage = (ev: MessageEvent<ReponseAnalyse>) => {
        if (ev.data.sorte === 'avancement') { avancer(ev.data.etape); return; }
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

  const url = URL.createObjectURL(fichier);
  const couleur = COULEURS[rang % COULEURS.length] as string;
  const titre = titreDuFichier(fichier.name);

  const carte: Piste = {
    id: `import-${rang}`,
    titre,
    sousTitre: `apporté · ${Math.round(carteBrute.tempoBpm)}`,
    fichier: url,
    couleur,
    licence: {
      nom: 'votre fichier',
      url: '',
      auteur: 'sur votre appareil',
      source: 'jamais téléversé',
    },
    tempoBpm: carteBrute.tempoBpm,
    subdivision: carteBrute.subdivision,
    offset: carteBrute.offset,
    duree: carteBrute.duree,
    notes: carteBrute.notes,
  };

  // L'étiquette porte sa carte : `chargerCarte` la rendra telle quelle au lieu
  // d'aller chercher un fichier qui n'existe sur aucun serveur.
  return { etiquette: { ...carte, carte }, url };
}
