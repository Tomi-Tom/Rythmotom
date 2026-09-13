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

/** Le clic d'un bouton de menu : sec, haut, discret. */
export function clicMenu(): void {
  jouerNotes([{ hz: 1200, quand: 0, duree: 0.045, volume: 0.08, forme: 'square' }]);
}

/** LANCER : la mise sous tension du tube, un balayage qui monte. */
export function misSousTension(): void {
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
