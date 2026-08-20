#!/usr/bin/env node
/**
 * Tire d'un morceau long l'extrait qu'on fera jouer.
 *
 * ─── POURQUOI UN EXTRAIT ────────────────────────────────────────────────────
 *
 * Les morceaux du catalogue durent trois à quatre minutes. C'est la longueur
 * d'un morceau, pas celle d'une partie : les bornes du genre tournent entre une
 * minute trente et deux minutes, et ce n'est pas une contrainte technique mais
 * une observation — au-delà, la main fatigue avant la fin, et une erreur à la
 * troisième minute coûte tout le travail des deux premières.
 *
 * ─── OÙ COUPER ──────────────────────────────────────────────────────────────
 *
 * Pas au début : les intros de ce répertoire sont longues, souvent sans
 * percussion, et donnent trente secondes de carte vide. Pas au hasard non plus,
 * sous peine de tomber en plein milieu d'une phrase.
 *
 * On coupe donc sur une **frontière de huit mesures**, la plus proche du premier
 * dixième du morceau. Huit mesures est l'unité de phrase de toute cette musique
 * — c'est ce qui rend un montage inaudible — et le tempo étant connu, la
 * frontière se calcule sans rien analyser.
 *
 * Le fondu d'entrée dure une demi-seconde : assez pour supprimer le clic d'une
 * coupe nette, assez peu pour ne pas manger la première attaque, dont l'analyse
 * a besoin pour caler sa grille.
 *
 * Usage :
 *   node scripts/extraire.mjs <source> <bpm> <sortie.m4a> [--duree 110]
 */

import { execFileSync } from 'node:child_process';

const [, , source, bpmTexte, sortie, ...reste] = process.argv;
if (source === undefined || bpmTexte === undefined || sortie === undefined) {
  console.error('usage : node scripts/extraire.mjs <source> <bpm> <sortie.m4a> [--duree 110]');
  process.exit(2);
}

const bpm = Number(bpmTexte);
const dureeVisee = Number(reste[reste.indexOf('--duree') + 1]) || 110;

/** Le débit des bandes du dépôt. Un jeu de rythme n'a pas besoin de plus. */
const DEBIT = '128k';
const FONDU = 0.5;
/** À quelle fraction du morceau on cherche la frontière de phrase. */
const ENTREE = 0.1;
/** Une phrase, en temps : huit mesures à quatre temps. */
const PHRASE_EN_TEMPS = 32;

const dureeDe = (chemin) => Number(execFileSync('ffprobe', [
  '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', chemin,
], { encoding: 'utf8' }).trim());

const totale = dureeDe(source);
const phrase = (PHRASE_EN_TEMPS * 60) / bpm;

// La frontière de phrase la plus proche du premier dixième — et jamais si tard
// qu'il ne resterait pas de quoi remplir l'extrait.
const maximum = Math.max(0, totale - dureeVisee);
const debut = Math.min(maximum, Math.round((totale * ENTREE) / phrase) * phrase);
const duree = Math.min(dureeVisee, totale - debut);

console.log(`\nextrait — ${sortie}`);
console.log(`  source     ${totale.toFixed(1)} s à ${bpm} bpm (phrase de ${phrase.toFixed(2)} s)`);
console.log(`  coupe      ${debut.toFixed(2)} s → ${(debut + duree).toFixed(2)} s  (${duree.toFixed(1)} s)`);

execFileSync('ffmpeg', [
  '-v', 'error', '-y',
  '-ss', String(debut), '-t', String(duree), '-i', source,
  // `-vn` : beaucoup de MP3 embarquent une pochette, que ffmpeg voit comme un
  // flux vidéo et tente de recopier dans le conteneur m4a — où elle n'a pas sa
  // place. L'extraction échouait alors sur « Could not write header », ce qui
  // ne dit rien de la pochette et donne l'impression que le morceau est en
  // cause.
  '-vn',
  '-af', `afade=t=in:st=0:d=${FONDU},afade=t=out:st=${(duree - FONDU).toFixed(3)}:d=${FONDU}`,
  '-c:a', 'aac', '-b:a', DEBIT,
  sortie,
], { stdio: 'inherit' });

console.log(`  → ${sortie}  (${(dureeDe(sortie)).toFixed(1)} s)\n`);
