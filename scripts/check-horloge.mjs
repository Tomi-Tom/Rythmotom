#!/usr/bin/env node
/**
 * Une seule horloge fait autorité, et c'est celle du son.
 *
 * C'est **la** règle d'un jeu de rythme, et c'est aussi celle qu'on casse sans
 * s'en apercevoir : il suffit qu'une correction pressée juge une frappe sur
 * `performance.now()` — parce que c'était plus simple à écrire là — pour que le
 * jeu devienne faux chez tous ceux dont la carte son a du retard, c'est-à-dire
 * la moitié des joueurs, sans qu'un seul test échoue.
 *
 * Ce script vérifie donc que le client ne mesure le temps qu'à travers
 * `AudioContext.currentTime` (directement, ou par `Chef.position()`), et que
 * les autres horloges ne servent qu'à ce à quoi elles sont bonnes :
 * `requestAnimationFrame` pour dessiner, `setInterval` pour réveiller
 * l'ordonnanceur, `performance.now()` pour dater une animation d'affichage.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RACINE = 'packages/client/src';

/** Les fichiers qui ont le droit de manipuler le temps du jeu. */
const HORLOGERS = [
  'audio/chef.ts', 'audio/lecteur.ts', 'audio/synthe.ts',
  'lib/epreuve.ts', 'ecrans/Jeu.tsx', 'ecrans/Calibration.tsx',
  // `attente()` : le retard entre le geste (`ev.timeStamp`) et son
  // traitement, retranché de la position audio. L'heure reste celle du son ;
  // l'horloge de l'écran ne sert qu'à dater l'évènement, qui vit sur elle.
  'ecrans/Jeu.logique.ts',
  // L'heure du **dessin** : l'heure audio prolongée entre deux paquets par
  // l'horloge de l'écran. Elle ne sert jamais au jugement.
  'lib/horloge.ts',
];

function fichiers(dossier) {
  const trouves = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) trouves.push(...fichiers(chemin));
    else if (/\.tsx?$/.test(nom)) trouves.push(chemin);
  }
  return trouves;
}

let fautes = 0;
console.log('\ncheck:horloge — le temps du jeu vient du son\n');

for (const chemin of fichiers(RACINE)) {
  const relatif = chemin.slice(RACINE.length + 1);
  const lignes = readFileSync(chemin, 'utf8').split('\n');

  for (const [i, ligne] of lignes.entries()) {
    const nue = ligne.replace(/^\s*(\*|\/\/).*$/, '');

    // `Date.now()` ne mesure rien d'utile ici : il saute quand l'horloge du
    // système est ajustée, et sa résolution est réduite par les navigateurs.
    // `lib/qualite/` date sa mémoire du palier (trente jours) : c'est un
    // calendrier, pas le temps du jeu, et rien n'y est jugé.
    if (/\bDate\.now\b|\bnew Date\b/.test(nue) && !relatif.startsWith('lib/qualite/')) {
      console.log(`  ÉCHEC ${relatif}:${i + 1} — Date : ni monotone, ni précise`);
      fautes += 1;
    }

    // `performance.now()` est monotone, mais c'est l'horloge de l'écran : elle
    // ignore la latence de la carte son, qui est précisément ce qu'on corrige.
    if (/\bperformance\.now\b/.test(nue) && !HORLOGERS.includes(relatif)) {
      console.log(`  ÉCHEC ${relatif}:${i + 1} — performance.now() hors des fichiers d'horloge`);
      fautes += 1;
    }
  }
}

// Le jugement doit lire l'horloge du meneur — donc celle du son — et jamais
// autre chose. Le nom a changé le jour où les enregistrements sont arrivés ;
// la règle, elle, n'a pas bougé, et c'est ce contrôle qui l'a signalé.
const jeu = readFileSync(join(RACINE, 'ecrans/Jeu.tsx'), 'utf8');
const lit = /meneur\.position\(\)/.test(jeu);
console.log(`  ${lit ? 'ok   ' : 'ÉCHEC'} le jugement lit la position du meneur`);
if (!lit) fautes += 1;

// Et les deux meneurs doivent la tirer de `AudioContext.currentTime`.
const epreuve = readFileSync(join(RACINE, 'lib/epreuve.ts'), 'utf8');
for (const [nom, motif] of [
  ['le meneur de synthèse', /chef\.position\(\)/],
  ['le meneur enregistré', /lecteur\.position\(\)/],
]) {
  const ok = motif.test(epreuve);
  console.log(`  ${ok ? 'ok   ' : 'ÉCHEC'} ${nom} lit une horloge audio`);
  if (!ok) fautes += 1;
}

console.log(fautes === 0
  ? '  ok    aucune horloge concurrente\n'
  : `\n  ${fautes} horloge(s) mal placée(s).\n`);

process.exit(fautes === 0 ? 0 : 1);
