#!/usr/bin/env node
/**
 * Lit un enregistrement et en écrit la carte de notes.
 *
 * ─── POURQUOI HORS LIGNE ────────────────────────────────────────────────────
 *
 * Analyser deux minutes de musique demande quelques secondes de calcul. Le
 * faire chez le joueur, c'est un écran d'attente au lancement de chaque
 * morceau, et une carte qui pourrait changer d'un navigateur à l'autre. Le
 * faire ici donne un **fichier** : lisible, versionné, testable, corrigeable à
 * la main si une mesure sonne mal.
 *
 * ─── CE QU'IL FAUT VÉRIFIER APRÈS COUP ──────────────────────────────────────
 *
 * `accord` est la part des attaques qui tombent sur la grille. Au-dessus de
 * 0,75 le calage est bon ; en dessous de 0,6, soit le tempo déclaré est faux,
 * soit le morceau n'a pas de pulsation régulière — et il ne faut pas s'en
 * servir, parce que le joueur tapera juste et le jeu lui dira le contraire.
 *
 * Usage :
 *   node scripts/analyser.mjs <audio.mp3> <bpm> <id> <titre> [--subdivision 4]
 */

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

import {
  chercherTempo, construireCarte, detecterOnsets, dureeSubdivision, fluxSpectral, NB_VOIES,
} from '../packages/engine/dist/index.js';

/**
 * De combien il faut dépasser le fond sonore pour compter comme une attaque.
 *
 * Réglé en regardant les nombres qui sortent, pas au jugé : à 1,6 le détecteur
 * ramasse chaque charleston et rend six notes par seconde, ce qui n'est pas un
 * jeu mais une épreuve de vitesse de doigt. À 2,4 il ne garde que ce qu'un
 * auditeur frapperait spontanément — trois par seconde, et les tenues
 * apparaissent enfin parce que les silences ne sont plus comblés.
 */
const MARGE = 2.4;

const [, , fichier, bpmTexte, id, titre, ...reste] = process.argv;
if (fichier === undefined || bpmTexte === undefined || id === undefined) {
  console.error('usage : node scripts/analyser.mjs <audio> <bpm> <id> <titre>');
  process.exit(2);
}

const bpm = Number(bpmTexte);
const subdivision = Number(reste[reste.indexOf('--subdivision') + 1]) || 4;
const TAUX = 22_050;

/**
 * Décode l'audio en mono, à taux réduit.
 *
 * 22 kHz suffit largement : les attaques vivent en dessous de 11 kHz, et
 * diviser le taux par deux divise le temps d'analyse d'autant. Le mono est une
 * nécessité, pas une économie — une attaque n'a pas de côté.
 */
function decoder(chemin) {
  const brut = execFileSync('ffmpeg', [
    '-v', 'error', '-i', chemin,
    '-ac', '1', '-ar', String(TAUX), '-f', 'f32le', '-',
  ], { maxBuffer: 1024 * 1024 * 400 });

  const flottants = new Float32Array(brut.buffer, brut.byteOffset, brut.length / 4);
  return Float64Array.from(flottants);
}

console.log(`\nanalyse — ${titre ?? id}\n`);

const signal = decoder(fichier);
const duree = signal.length / TAUX;
console.log(`  durée      ${duree.toFixed(1)} s`);

const flux = fluxSpectral(signal, TAUX);

// L'écart minimal suit le tempo plutôt qu'une valeur en millisecondes : deux
// doubles-croches consécutives sont séparées de 150 ms à 100 bpm et de 105 ms à
// 142, et un seuil fixe garderait les unes en supprimant les autres.
const ecartMin = dureeSubdivision(bpm, subdivision) * 0.9;
const onsets = detecterOnsets(flux, { marge: MARGE, ecartMin });
console.log(`  attaques   ${onsets.length}  (${(onsets.length / duree).toFixed(1)} par seconde)`);

// On cherche le tempo au lieu de croire celui qu'on nous donne : le catalogue
// annonçait 142 pour un morceau qui est à 143, et ce point d'écart faisait
// tomber l'accord de 99,8 % à 68 %.
const tempo = chercherTempo(onsets, bpm, subdivision);
const calage = { offset: tempo.offset, accord: tempo.accord };
console.log(`  tempo      ${tempo.bpm} bpm${tempo.bpm !== bpm ? ` (annoncé ${bpm})` : ''}, `
  + `subdivision ${subdivision}`);
console.log(`  offset     ${(calage.offset * 1000).toFixed(0)} ms`);
console.log(`  accord     ${(calage.accord * 100).toFixed(1)} %`);

if (calage.accord < 0.6) {
  console.error(
    `\n  ÉCHEC : seules ${(calage.accord * 100).toFixed(0)} % des attaques tombent sur la `
    + `grille.\n  Le tempo déclaré est probablement faux, ou le morceau n'a pas de `
    + `pulsation régulière.\n  Ne pas s'en servir : le joueur taperait juste et le jeu lui `
    + `dirait le contraire.\n`,
  );
  process.exit(1);
}

const notes = construireCarte(onsets, {
  bpm: tempo.bpm, subdivision, offset: calage.offset, nbVoies: NB_VOIES,
});

const parVoie = new Array(NB_VOIES).fill(0);
for (const n of notes) parVoie[n.voie] += 1;
const tenues = notes.filter((n) => n.tenue).length;

console.log(`  notes      ${notes.length}  (${(notes.length / duree).toFixed(1)} par seconde)`);
console.log(`  voies      ${parVoie.join(' / ')}`);
console.log(`  tenues     ${tenues}`);

const sortie = `packages/client/src/pistes/${id}.json`;
writeFileSync(sortie, `${JSON.stringify({
  id, tempoBpm: tempo.bpm, subdivision, offset: calage.offset, duree,
  accord: calage.accord,
  notes: notes.map((n) => ({
    // Arrondi à la milliseconde : la grille est régulière, donc les décimales
    // au-delà ne portent aucune information et triplent le poids du fichier.
    i: Math.round(n.instant * 1000) / 1000,
    p: n.pas,
    v: n.voie,
    f: n.tenue ? Math.round(n.fin * 1000) / 1000 : undefined,
    force: Math.round(n.force * 100) / 100,
  })),
}, null, 0)}\n`);

console.log(`\n  → ${sortie}\n`);
