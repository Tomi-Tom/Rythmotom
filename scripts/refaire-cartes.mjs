#!/usr/bin/env node
/**
 * Refait toutes les cartes du catalogue.
 *
 * ─── POURQUOI CE SCRIPT EXISTE ──────────────────────────────────────────────
 *
 * `analyser.mjs` prend un tempo en argument, et ce tempo n'était écrit nulle
 * part : il vivait dans la ligne de commande qu'on avait tapée un jour. Changer
 * un réglage de détection voulait donc dire retrouver douze commandes perdues,
 * dont quatre avaient un `--min` et une un `auto`. C'est exactement le genre de
 * savoir qui disparaît, et sans lequel on n'ose plus toucher aux réglages.
 *
 * La recette est maintenant dans la carte elle-même : chaque fichier de
 * `public/cartes/` porte le tempo **mesuré**, qui est meilleur que celui qu'on
 * avait annoncé. On repart de lui, et la recherche fine le confirme ou le
 * corrige à nouveau.
 *
 * Usage :
 *   node scripts/refaire-cartes.mjs [id...]     (tout le catalogue par défaut)
 */

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const CARTES = 'packages/client/public/cartes';
const MUSIQUE = 'packages/client/public/musique';

const demandes = process.argv.slice(2);
const ids = readdirSync(CARTES)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace(/\.json$/, ''))
  .filter((id) => demandes.length === 0 || demandes.includes(id));

if (ids.length === 0) {
  console.error('aucune carte à refaire');
  process.exit(2);
}

const echecs = [];

for (const id of ids) {
  const carte = JSON.parse(readFileSync(`${CARTES}/${id}.json`, 'utf8'));
  const args = [
    'scripts/analyser.mjs',
    `${MUSIQUE}/${id}.m4a`,
    String(carte.tempoBpm),
    id,
    id,
  ];
  // On n'impose pas la subdivision : le script essaie binaire puis ternaire et
  // garde celle qui accroche. La figer ici reconduirait éternellement le choix
  // fait la première fois — y compris quand il était mauvais.

  try {
    execFileSync('node', args, { stdio: 'inherit' });
  } catch {
    echecs.push(id);
  }
}

if (echecs.length > 0) {
  console.error(`\néchecs : ${echecs.join(', ')}\n`);
  process.exit(1);
}
console.log(`\n${ids.length} cartes refaites.\n`);
