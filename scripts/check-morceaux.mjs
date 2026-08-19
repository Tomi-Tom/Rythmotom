#!/usr/bin/env node
/**
 * Ce qu'un morceau doit valoir, vérifié sur le paquet construit.
 *
 * Les tests de `packages/engine` couvrent déjà les partitions ; ce script
 * regarde ce qu'eux ne peuvent pas voir, parce qu'il tourne **après le build**,
 * sur ce qui sera réellement livré :
 *
 * - le répertoire est bien exporté et lisible depuis `dist` ;
 * - le poids du jeu tient dans son budget, musique comprise — et la musique ne
 *   pèse rien, ce qui est tout l'argument du projet et mérite d'être mesuré
 *   plutôt qu'affirmé.
 */

import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { REPERTOIRE, dureeDe } from '../packages/engine/dist/index.js';

/** Budget du premier écran, en kilo-octets bruts. */
const BUDGET_KO = 320;

let fautes = 0;
const dire = (ok, texte) => {
  console.log(`  ${ok ? 'ok   ' : 'ÉCHEC'} ${texte}`);
  if (!ok) fautes += 1;
};

console.log('\ncheck:morceaux — le répertoire, depuis le paquet construit\n');

dire(REPERTOIRE.length === 3, `trois morceaux — ${REPERTOIRE.length}`);

let secondes = 0;
for (const m of REPERTOIRE) {
  const duree = dureeDe(m);
  secondes += duree;
  const notes = m.melodie.notes.length;
  console.log(`  · ${m.titre.padEnd(12)} ${m.tempoBpm} bpm  ${duree.toFixed(0).padStart(3)} s  `
    + `${String(notes).padStart(3)} notes de mélodie`);
}
dire(secondes > 120, `plus de deux minutes de musique en tout — ${secondes.toFixed(0)} s`);

// ─── Le poids, qui est l'argument du projet ──────────────────────────────────

const dist = 'packages/client/dist/assets';
let js = 0;
let audio = 0;
try {
  for (const f of readdirSync(dist)) {
    const poids = statSync(join(dist, f)).size;
    if (/\.(mp3|ogg|wav|m4a|flac)$/i.test(f)) audio += poids;
    else if (f.endsWith('.js') || f.endsWith('.css')) js += poids;
  }
} catch {
  console.log('  (dist absent : lancer `npm run build` avant)');
  process.exit(1);
}

dire(audio === 0, `zéro octet d'audio livré — ${audio} o`);
dire(js / 1024 < BUDGET_KO,
  `le premier écran tient dans ${BUDGET_KO} Ko — ${(js / 1024).toFixed(1)} Ko`);

console.log(
  `\n  ${secondes.toFixed(0)} secondes de musique pour ${audio} octet(s) d'audio.\n`,
);

process.exit(fautes === 0 ? 0 : 1);
