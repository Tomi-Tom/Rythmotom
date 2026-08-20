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
 * ─── IL NE TOUCHE PAS AUX CARTES ÉCRITES ────────────────────────────────────
 *
 * Une carte portant `ecrite: true` a été posée à la main dans l'éditeur. La
 * réanalyser reviendrait à jeter un travail de plusieurs heures pour le
 * remplacer par une carte de machine — et le script, lancé sans argument sur
 * tout le catalogue, le ferait sans que personne l'ait demandé. Il les saute,
 * et le dit.
 *
 * On peut passer outre en nommant le morceau : demander explicitement à
 * réanalyser `zen-devils` est une décision, pas un accident.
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
const epargnes = [];

for (const id of ids) {
  const carte = JSON.parse(readFileSync(`${CARTES}/${id}.json`, 'utf8'));

  // Une carte écrite n'est réanalysée que si on la nomme.
  if (carte.ecrite === true && demandes.length === 0) {
    epargnes.push(id);
    continue;
  }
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

if (epargnes.length > 0) {
  console.log(`\n  écrites à la main, laissées telles quelles : ${epargnes.join(', ')}`);
  console.log('  (les nommer explicitement pour les réanalyser quand même)');
}

if (echecs.length > 0) {
  console.error(`\néchecs : ${echecs.join(', ')}\n`);
  process.exit(1);
}
console.log(`\n${ids.length - epargnes.length} cartes refaites.\n`);
