#!/usr/bin/env node
/**
 * Le dépôt ne contient ni musique ni carte du répertoire personnel.
 *
 * Ce script existe parce que la contradiction a duré : le README, `GAMES.md`
 * et `locales.ts` affirmaient tous les trois que `_local/` était ignoré, alors
 * que 429 fichiers et quinze mégaoctets y étaient versionnés depuis le commit
 * `236d319`. Une affirmation qui n'est vérifiée par rien finit par mentir.
 *
 * Il porte le préfixe `check-` comme ses trois voisins, parce qu'il est branché
 * dans `npm run check` : ce qui n'est pas lancé à chaque fois ne garde rien.
 */

import { execFileSync } from 'node:child_process';

/** Ce qui ne doit jamais être suivi par git, et la raison de chacun. */
const INTERDITS = [
  ['_AUDIO/', 'de la musique sous copyright'],
  ['_local/', 'un index qui nomme des bandes commerciales'],
  ['packages/client/public/appariement/', 'une copie périssable de _local/'],
];

let fautes = 0;

console.log('\ncheck:purete-depot — ni musique ni carte personnelle dans le dépôt\n');

for (const [chemin, raison] of INTERDITS) {
  const suivis = execFileSync('git', ['ls-files', '--', chemin], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);

  if (suivis.length > 0) {
    fautes += 1;
    console.error(
      `  ÉCHEC ${chemin} — ${suivis.length} fichier(s) suivis par git (${raison})`,
    );
    for (const f of suivis.slice(0, 5)) console.error(`        ${f}`);
    if (suivis.length > 5) console.error(`        … et ${suivis.length - 5} autres`);
  } else {
    console.log(`  ok    ${chemin} — rien de suivi`);
  }
}

/*
 * Le suivi ne suffit pas : un fichier retiré de l'index reste dans les objets
 * du dépôt tant que l'historique le nomme. Cette dernière vérification reste
 * rouge jusqu'à ce que l'historique soit réécrit — c'est la tâche A2 du plan,
 * qui est destructive et que Tom lance lui-même.
 */
const dansHistoire = execFileSync(
  'git',
  ['log', '--all', '--format=%H', '--name-only', '--', '_local/', '_AUDIO/'],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
)
  .split('\n')
  .filter((l) => l.startsWith('_local/') || l.startsWith('_AUDIO/'));

if (dansHistoire.length > 0) {
  fautes += 1;
  console.error(
    `  ÉCHEC l'historique nomme encore ${dansHistoire.length} chemin(s) interdits — voir la tâche A2 du plan`,
  );
} else {
  console.log(`  ok    l'historique ne nomme aucun chemin interdit`);
}

console.log(
  fautes === 0
    ? '\n  ok    le dépôt est propre\n'
    : `\n  ${fautes} faute(s) — le dépôt porte ce qu'il dit ne pas porter.\n`,
);

process.exit(fautes === 0 ? 0 : 1);
