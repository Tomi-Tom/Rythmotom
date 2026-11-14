/**
 * Les sons d'interface : menu, transitions, série cassée.
 *
 * Distincts de `Synthe`, qui joue la musique du morceau — ici rien n'a de
 * hauteur musicale, tout est un geste ponctuel. Zéro fichier : le jeu entier
 * tient la promesse « pas un octet d'audio », l'interface aussi.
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

/** Les partiels d'une cloche : bourdon, fondamentale, tierce mineure, quinte, nominale. */
const PARTIELS = [[0.5, 0.32, 3.2], [1, 0.5, 2], [1.19, 0.22, 1.4], [1.5, 0.12, 1], [2, 0.28, 1.3], [2.74, 0.1, 0.7]] as const;

/** Un coup de cloche, ses partiels inharmoniques à décroissances différentes. */
function cloche(hz: number, quand: number, volume: number, longueur = 1): Note[] {
  return PARTIELS.map(([r, a, d]) => ({
    hz: hz * r, quand, duree: d * 0.7 * longueur, volume: volume * a, forme: 'sine' as const,
  }));
}

/** Le clic d'un bouton : un petit coup de bois, sec et discret. */
export function clicMenu(): void {
  jouerNotes([
    { hz: 820, quand: 0, duree: 0.035, volume: 0.07, forme: 'triangle' },
    { hz: 410, quand: 0, duree: 0.05, volume: 0.05, forme: 'sine' },
  ]);
}

/** La corde qu'on tire : un coup de la grosse cloche, qui annonce l'air. */
export function misSousTension(): void {
  jouerNotes(cloche(196, 0, 0.16, 1.4));
}

/** La série qui casse : une chute sourde, pas une alarme. */
export function serieCassee(): void {
  jouerNotes([
    { hz: 320, quand: 0, duree: 0.1, volume: 0.09, forme: 'triangle' },
    { hz: 160, quand: 0.05, duree: 0.2, volume: 0.08, forme: 'triangle' },
  ]);
}

/** « À toute volée ! » : les quatre cloches, en carillon descendant puis remontant. */
export function carillon(): void {
  const air = [587, 698, 880, 1175, 880, 698, 587, 1175, 1397, 1175];
  jouerNotes(air.flatMap((hz, i) => cloche(hz / 2, i * 0.19, 0.09)));
}
