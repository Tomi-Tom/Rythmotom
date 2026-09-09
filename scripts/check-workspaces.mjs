#!/usr/bin/env node
/**
 * Aucun paquet sous `packages/` n'est oublié par les workspaces.
 *
 * La leçon vient d'ailleurs dans la collection : un paquet ajouté à
 * `packages/` sans être ajouté à `workspaces` dans `package.json` a ses tests
 * qui existent, passent en local si on les lance à la main, et ne tournent
 * jamais dans `npm test` racine — silencieusement.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const racine = process.cwd();
const pkg = JSON.parse(readFileSync(join(racine, 'package.json'), 'utf8'));
const workspaces = new Set(pkg.workspaces ?? []);

const reels = readdirSync(join(racine, 'packages')).filter(
  (nom) => statSync(join(racine, 'packages', nom)).isDirectory(),
);

const oublies = reels
  .map((nom) => `packages/${nom}`)
  .filter((chemin) => !workspaces.has(chemin));

if (oublies.length > 0) {
  console.error(`Paquets absents de "workspaces" : ${oublies.join(', ')}`);
  process.exit(1);
}
console.log(`${reels.length} paquet(s) sous packages/, tous dans "workspaces".`);
