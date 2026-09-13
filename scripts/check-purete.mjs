#!/usr/bin/env node
/**
 * Le moteur reste pur.
 *
 * `packages/engine` ne doit connaître ni le DOM, ni Web Audio, ni l'horloge du
 * navigateur. Ce n'est pas une élégance : c'est ce qui permet de tester la
 * notation, le jugement et le partage des voies en Node, sans monter un
 * navigateur — et donc de les tester vraiment.
 *
 * La règle se perd toujours de la même façon : quelqu'un a besoin d'une seule
 * petite chose, un `performance.now()` ou un `window.matchMedia`, et le paquet
 * cesse d'être exécutable hors du navigateur sans que rien ne le signale avant
 * l'intégration continue.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RACINE = 'packages/engine/src';

/** Ce qu'un moteur pur ne peut pas nommer. */
const INTERDITS = [
  [/\bwindow\b/, 'window'],
  [/\bdocument\b/, 'document'],
  [/\bnavigator\b/, 'navigator'],
  [/\blocalStorage\b/, 'localStorage'],
  [/\bAudioContext\b/, 'AudioContext'],
  [/\bperformance\.now\b/, 'performance.now()'],
  [/\brequestAnimationFrame\b/, 'requestAnimationFrame'],
  [/\bsetTimeout\b/, 'setTimeout'],
  [/\bsetInterval\b/, 'setInterval'],
  [/\bnew Date\b/, 'new Date'],
  [/\bDate\.now\b/, 'Date.now()'],
];

/**
 * `Math.random` est interdit à part, avec sa propre raison.
 *
 * Un moteur qui tire au sort n'est plus reproductible : deux exécutions de la
 * même partition donneraient deux jeux différents, et un test qui échoue une
 * fois sur dix ne serait jamais corrigé.
 */
INTERDITS.push([/\bMath\.random\b/, 'Math.random()']);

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
console.log('\ncheck:purete — le moteur ne connaît pas le navigateur\n');

/*
 * ─── ET LE CLIENT NE CONNAÎT PAS NODE ───────────────────────────────────────
 *
 * La réciproque, qui est devenue nécessaire le jour où `vite.config.ts` a eu
 * besoin des types de Node : ils sont désormais visibles depuis tout le paquet
 * client, et rien n'empêcherait plus un `import { readFileSync } from
 * 'node:fs'` au milieu d'un composant. Cela compilerait, passerait les tests,
 * et casserait dans le navigateur — au chargement, sans message utile.
 *
 * La configuration de Vite est le seul fichier qui a le droit d'en importer :
 * elle tourne dans Node, pas dans la page.
 *
 * Et les tests, depuis la tâche 5.1 : `styles.palette.test.ts` lit la feuille
 * de style en texte pour vérifier ses cinq couleurs, ce que ni jsdom ni le
 * `?raw` de Vite ne savent faire. L'exception est sûre parce qu'elle est
 * structurelle : un `*.test.ts` n'est importé par aucun module de la page, il
 * n'entre donc dans aucun paquet livré au navigateur. C'est le bundle qu'on
 * protège ici, pas le répertoire.
 */
const CLIENT = 'packages/client/src';
const TEST = /\.test\.tsx?$/;
for (const chemin of fichiers(CLIENT).filter((c) => !TEST.test(c))) {
  const lignes = readFileSync(chemin, 'utf8').split('\n');
  for (const [i, ligne] of lignes.entries()) {
    const nue = ligne.replace(/^\s*(\*|\/\/).*$/, '');
    if (/from 'node:|require\('node:/.test(nue)) {
      console.log(`  ÉCHEC ${chemin}:${i + 1} — le client importe un module de Node`);
      fautes += 1;
    }
  }
}

for (const chemin of fichiers(RACINE)) {
  const lignes = readFileSync(chemin, 'utf8').split('\n');
  for (const [i, ligne] of lignes.entries()) {
    // Les commentaires ont le droit de nommer ce qu'ils expliquent : c'est
    // même là qu'on écrit pourquoi telle chose vit dans le client.
    const nue = ligne.replace(/^\s*(\*|\/\/).*$/, '');
    for (const [motif, nom] of INTERDITS) {
      if (motif.test(nue)) {
        console.log(`  ÉCHEC ${chemin}:${i + 1} — ${nom}`);
        fautes += 1;
      }
    }
  }
}

console.log(fautes === 0
  ? '  ok    aucune dépendance au navigateur, ni du client à Node\n'
  : `\n  ${fautes} entorse(s) à la pureté du moteur.\n`);

process.exit(fautes === 0 ? 0 : 1);
