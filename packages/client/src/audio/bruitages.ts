/**
 * Les sons d'interface : menu, transitions, série cassée.
 *
 * Distincts de `Synthe`, qui joue la musique du morceau — ici rien n'a de
 * hauteur musicale, tout est un geste ponctuel. Presque aucun fichier : le jeu
 * tenait la promesse « pas un octet d'audio » ; seules les deux cloches du
 * clocher, plus bas, sont de vrais enregistrements.
 *
 * ─── SUR LE BUS DU CADRE COMMUN ─────────────────────────────────────────────
 *
 * Ils sortent par `bus()` de `@tombp/arcade`, pas par `ctx.destination` : le
 * curseur de volume du joueur les règle donc comme il règle le reste de la
 * collection, sans qu'on ait à lui passer une valeur. Et le contexte est
 * celui du paquet — un onglet n'a droit qu'à un petit nombre d'`AudioContext`,
 * et en ouvrir un par module est le meilleur moyen de se retrouver muet.
 *
 * `Synthe` garde le sien, et c'est délibéré : l'écran de jeu **ferme** son
 * contexte en partant, ce qu'il ne doit jamais faire à un contexte partagé.
 */
import { bus, deverrouiller } from '@tombp/arcade';

interface Note {
  hz: number;
  quand: number;
  duree: number;
  volume: number;
  forme?: OscillatorType;
}

function jouerNotes(notes: readonly Note[]): void {
  // `deverrouiller()` sans rien d'asynchrone avant : sur iOS Safari, une
  // continuation `await` entre le geste et cet appel perd le jeton du geste.
  const ctx = deverrouiller();
  const sortie = bus();
  if (ctx === null || sortie === null) return;

  const t0 = ctx.currentTime;
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = note.forme ?? 'triangle';
    osc.frequency.setValueAtTime(note.hz, t0 + note.quand);
    gain.gain.setValueAtTime(0, t0 + note.quand);
    gain.gain.linearRampToValueAtTime(note.volume, t0 + note.quand + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.quand + note.duree);
    osc.connect(gain);
    gain.connect(sortie);
    osc.start(t0 + note.quand);
    osc.stop(t0 + note.quand + note.duree + 0.02);
  }
}

/** Le clic d'un bouton de menu : sec, haut, discret. */
export function clicMenu(): void {
  jouerNotes([{ hz: 1200, quand: 0, duree: 0.045, volume: 0.08, forme: 'square' }]);
}

/*
 * ─── LES VRAIES CLOCHES ──────────────────────────────────────────────────────
 *
 * Deux sons du clocher sont des enregistrements, pas des synthèses : une
 * cloche de bronze sonne par ses partiels inharmoniques, et aucune addition
 * de sinus ne trompe l'oreille. Source : St. Martin, Lorch (Rheingau), cloches
 * 2 « Martinus » et 3 « Johannes », enregistrées par RichHein, Wikimedia
 * Commons, **CC0** (domaine public). Découpe, mixage et fondus :
 * `public/sons/LISEZMOI.txt`.
 *
 * Les fichiers sont décodés hors de tout contexte (un `AudioBuffer` ne
 * dépend pas du contexte qui l'a décodé) : on les prépare sans ouvrir le son,
 * et on les joue sur le bus commun, au volume du joueur.
 */
const SONS = { corde: '/sons/cloche-corde.mp3', volee: '/sons/a-toute-volee.mp3' } as const;
type Son = keyof typeof SONS;
const tampons = new Map<Son, AudioBuffer | null>();
const enCours = new Map<Son, Promise<void>>();

/** Va chercher et décode un son, une seule fois. Sans réseau ni décodeur : rien. */
export function prechargerSon(son: Son): Promise<void> {
  const deja = enCours.get(son);
  if (deja !== undefined) return deja;
  const Hors = typeof window === 'undefined' ? undefined : window.OfflineAudioContext;
  if (Hors === undefined || typeof fetch !== 'function') return Promise.resolve();
  const p = fetch(SONS[son])
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((octets) => new Hors(1, 1, 44100).decodeAudioData(octets))
    .then((t) => { tampons.set(son, t); })
    .catch(() => { tampons.set(son, null); });
  enCours.set(son, p);
  return p;
}

/** Joue un son préparé ; faux s'il n'est pas (encore) là. */
function jouerSon(son: Son, volume: number): boolean {
  const tampon = tampons.get(son);
  if (tampon === undefined || tampon === null) return false;
  const ctx = deverrouiller();
  const sortie = bus();
  if (ctx === null || sortie === null) return false;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = tampon;
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(sortie);
  source.start();
  return true;
}

/**
 * LANCER : on tire la corde, la grosse cloche donne un coup.
 *
 * Si l'enregistrement n'est pas encore arrivé, l'ancien balayage le remplace :
 * le clic ne reste jamais muet.
 */
export function misSousTension(): void {
  if (jouerSon('corde', 0.7)) return;
  jouerNotes([
    { hz: 220, quand: 0, duree: 0.05, volume: 0.1, forme: 'sawtooth' },
    { hz: 1800, quand: 0.02, duree: 0.22, volume: 0.09, forme: 'sine' },
  ]);
}

/** La série qui casse : une chute sourde, pas une alarme. */
export function serieCassee(): void {
  jouerNotes([
    { hz: 320, quand: 0, duree: 0.1, volume: 0.11, forme: 'square' },
    { hz: 160, quand: 0.05, duree: 0.2, volume: 0.09, forme: 'triangle' },
  ]);
}

/** « À toute volée ! » : deux cloches lancées ensemble. Muet si le son manque. */
export function carillon(): void {
  jouerSon('volee', 0.75);
}
