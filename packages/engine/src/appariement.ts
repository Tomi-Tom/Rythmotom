/**
 * Retrouver une carte déjà faite à partir du fichier que le joueur apporte.
 *
 * ─── LE PROBLÈME QUE ÇA RÉSOUT ──────────────────────────────────────────────
 *
 * Le répertoire personnel — quatre cent vingt-neuf cartes analysées hors ligne
 * — ne se joue qu'ici, sur la machine qui a les fichiers. En ligne, le rayon
 * « 持ち込み » sait déjà lire un fichier apporté, mais il en refait l'analyse à
 * chaque fois : huit secondes d'attente, et une carte *devinée* alors qu'une
 * carte *réglée* existe déjà.
 *
 * L'appariement livre les cartes sans livrer la musique. Le joueur apporte son
 * fichier ; on reconnaît lequel c'est ; on lui rend la carte faite pour lui.
 * Aucun octet d'audio n'a changé de main — ce sont deux moitiés qui se
 * rejoignent sur son appareil, et nulle part ailleurs.
 *
 * ─── POURQUOI UNE EMPREINTE ET PAS LE TITRE ─────────────────────────────────
 *
 * L'index livré pourrait nommer les morceaux en clair. Il ne le fait pas : ce
 * serait publier la table des matières de bandes-son commerciales, ce qui n'est
 * pas le sujet du jeu et attire l'ennui sans rien apporter à personne. On livre
 * des empreintes et des durées. Le titre affiché vient du fichier du joueur,
 * donc de chez lui.
 *
 * Ce n'est pas un secret cryptographique et ça n'a pas à en être un — juste la
 * différence entre livrer de la donnée opaque et publier un catalogue.
 *
 * ─── LE PIÈGE UNICODE, QUI COÛTE UNE APRÈS-MIDI SI ON L'IGNORE ──────────────
 *
 * Ces noms de fichiers sont en japonais, et les formes de normalisation ne sont
 * pas les mêmes des deux côtés : macOS range ses noms en **NFD** (le dakuten de
 * « が » est un caractère séparé), Windows et la plupart des archives en
 * **NFC**. Deux chaînes qui s'affichent identiques donnent alors deux
 * empreintes différentes, et l'appariement échoue sans rien dire — le joueur
 * voit seulement que l'analyse se relance.
 *
 * D'où la normalisation en NFC des deux côtés, ici, une fois pour toutes.
 */

/** Un hachage stable — FNV-1a, puis l'avalanche de Murmur. */
function hacherTexte(graine: number, texte: string): number {
  let h = (0x811c9dc5 ^ graine) >>> 0;
  for (let i = 0; i < texte.length; i += 1) {
    h ^= texte.charCodeAt(i) + 0x9e3779b9;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Les extensions qu'on retire : celles que le jeu sait décoder. */
const EXTENSION = /\.(mp3|m4a|flac|wav|ogg|opus)$/i;

/**
 * Ramène un nom de fichier à la forme sur laquelle on compare.
 *
 * L'extension part — le même morceau peut être un `.mp3` ici et un `.ogg` là.
 * La casse et les espaces multiples partent aussi, parce qu'ils survivent mal à
 * un passage par un lecteur, une archive ou un renommage.
 *
 * Rien de plus ambitieux : on ne retire ni la ponctuation ni les crochets, qui
 * portent du sens dans ces titres, et toute normalisation plus large
 * rapprocherait des morceaux réellement distincts.
 */
export function normaliserNom(nom: string): string {
  const base = nom.slice(nom.lastIndexOf('/') + 1);
  return base
    .replace(EXTENSION, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * L'empreinte d'un nom de fichier : seize chiffres hexadécimaux.
 *
 * Deux passes de graines différentes, concaténées. Une seule passe tiendrait
 * sur trente-deux bits, où quatre cents entrées donnent déjà une chance sur
 * cinquante mille de collision — assez rare pour ne jamais être remarqué, assez
 * fréquent pour livrer un jour la mauvaise carte à quelqu'un. La durée est
 * vérifiée par-dessus, mais mieux vaut deux verrous qu'un.
 */
export function empreinteDe(nom: string): string {
  const n = normaliserNom(nom);
  const a = hacherTexte(0, n).toString(16).padStart(8, '0');
  const b = hacherTexte(0x5bf03635, n).toString(16).padStart(8, '0');
  return a + b;
}

/**
 * L'écart de durée toléré entre le fichier apporté et la carte, en secondes.
 *
 * Le même morceau encodé deux fois ne dure pas exactement pareil : un encodeur
 * MP3 ajoute un silence d'amorce, un ré-encodage arrondit à la trame. Un tiers
 * de seconde couvre ces écarts-là.
 *
 * Il ne couvre volontairement pas une version longue ou un remix : ceux-là
 * doivent être analysés, parce que la carte d'un autre montage serait fausse du
 * début à la fin.
 */
export const ECART_DUREE_MAX = 0.35;

/** Ce que l'index livré retient d'un morceau : de quoi le reconnaître, rien de plus. */
export interface EntreeAppariement {
  /** L'empreinte du nom de fichier d'origine. */
  readonly e: string;
  /** Sa durée en secondes, qui sert de second verrou. */
  readonly d: number;
}

/**
 * Cherche l'entrée qui correspond au fichier apporté.
 *
 * Rend `undefined` plutôt que la meilleure approximation : un appariement
 * douteux donnerait une carte décalée, ce qui est bien pire qu'une analyse. En
 * cas d'égalité d'empreinte — collision, ou deux encodages du même morceau — on
 * garde la durée la plus proche.
 */
export function apparier(
  entrees: readonly EntreeAppariement[], nomFichier: string, duree: number,
): EntreeAppariement | undefined {
  const empreinte = empreinteDe(nomFichier);
  let meilleure: EntreeAppariement | undefined;
  let ecartMeilleur = Infinity;

  for (const entree of entrees) {
    if (entree.e !== empreinte) continue;
    const ecart = Math.abs(entree.d - duree);
    if (ecart > ECART_DUREE_MAX) continue;
    if (ecart < ecartMeilleur) { meilleure = entree; ecartMeilleur = ecart; }
  }

  return meilleure;
}
