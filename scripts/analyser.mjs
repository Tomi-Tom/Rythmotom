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
  chercherTempo, chercherTempoLibre, construireCarte, detecterOnsets, dureeSubdivision,
  ecrireCarteJSON, fluxSpectral, NB_VOIES,
} from '../packages/engine/dist/index.js';

/**
 * La densité visée, en notes par seconde, avant répartition par difficulté.
 *
 * ─── POURQUOI UNE CIBLE ET NON UN SEUIL ─────────────────────────────────────
 *
 * La première version fixait la marge de détection à 2,4 pour tout le monde.
 * Cela marchait sur de l'électro aérée et s'effondrait sur du hardcore : quand
 * un morceau frappe sans discontinuer, la médiane locale du flux est haute
 * partout, presque rien ne la dépasse de 2,4 fois, et l'on obtenait **une note
 * par seconde sur un titre à 205** — un morceau furieux transformé en berceuse.
 *
 * Le seuil adaptatif détecte les *accents* ; sur un morceau régulier, ce qu'on
 * veut, ce sont les *coups*. Il n'existe donc pas de bonne valeur universelle,
 * seulement une bonne densité de jeu. On balaie les marges et l'on garde celle
 * qui en approche le plus — ce que ferait un humain à l'oreille, en moins long.
 *
 * ─── CE FICHIER EST UNE RÉSERVE, PAS UNE CARTE ──────────────────────────────
 *
 * La cible a longtemps valu 3,6, c'est-à-dire la densité de jeu qu'on voulait
 * obtenir. C'était confondre deux choses. Ce que le script écrit n'est pas ce
 * que le joueur reçoit : `repartirPiste` taille dedans, en suivant l'intensité
 * du morceau. Et il ne peut tailler que dans ce qu'il trouve — avec 3,1
 * attaques par seconde en réserve, le drop de *Jaycore* ne pouvait pas dépasser
 * 3,5 notes par seconde quoi qu'on demande.
 *
 * On détecte donc **largement**, quitte à ramasser des résonances et des
 * artefacts de compression au passage : ils arrivent avec une force faible, et
 * la sculpture les écarte la première. Détecter généreusement puis choisir
 * sévèrement donne un bien meilleur résultat que l'inverse, où le choix n'a
 * simplement rien à se mettre sous la dent.
 */
const DENSITE_VISEE = 6.5;

/** Les marges essayées, de la plus permissive à la plus stricte. */
const MARGES = [1.02, 1.06, 1.1, 1.15, 1.3, 1.5, 1.7, 1.9, 2.1, 2.4, 2.8, 3.2];

const [, , fichier, bpmTexte, id, titre, ...reste] = process.argv;
if (fichier === undefined || bpmTexte === undefined || id === undefined) {
  console.error('usage : node scripts/analyser.mjs <audio> <bpm> <id> <titre>');
  process.exit(2);
}

// `auto` quand personne n'a mesuré le tempo : le script le cherche alors sur
// toute la plage utile au lieu d'affiner autour d'une valeur annoncée.
const auto = bpmTexte === 'auto';
const bpm = auto ? 0 : Number(bpmTexte);

/*
 * ─── BINAIRE OU TERNAIRE, IL FAUT ESSAYER LES DEUX ──────────────────────────
 *
 * La subdivision valait quatre, sans discussion. Sur *The Lab*, annoncé à 144,
 * cela donnait **72 % d'accord** : un quart des attaques jetées, une carte
 * pleine de trous, et rien pour dire pourquoi. Le morceau est en shuffle — ses
 * croches sont des triolets — et sur une grille à trois il monte à 97 %.
 *
 * Le piège est qu'un morceau ternaire ne se signale pas : il s'analyse
 * simplement mal, et l'on met ça sur le compte du détecteur. On essaie donc les
 * deux grilles et l'on garde celle qui accroche, à moins qu'on ne l'impose.
 * Quatre l'emporte à égalité, le binaire étant de loin le plus courant.
 */
const impose = reste.indexOf('--subdivision') >= 0;
const SUBDIVISIONS = impose ? [Number(reste[reste.indexOf('--subdivision') + 1])] : [4, 3];

/*
 * La borne basse de la recherche à l'aveugle.
 *
 * Elle existe à cause du piège des multiples : un morceau à 180 s'aligne aussi
 * parfaitement sur une grille à 90, une note sur deux tombant simplement dans
 * le vide. La recherche préférant le tempo le plus lent — ce qui évite les
 * cartes deux fois trop denses — elle rendait « 90 bpm » pour du hardcore.
 *
 * La grille est identique dans les deux cas et le jeu s'en moque ; l'étiquette
 * affichée au joueur, non. On dit donc au script dans quel monde il cherche.
 */
const min = Number(reste[reste.indexOf('--min') + 1]) || 80;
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

/** Cherche attaques et tempo pour une subdivision donnée. */
function tenter(subdivision) {
  // L'écart minimal suit le tempo plutôt qu'une valeur en millisecondes : deux
  // doubles-croches consécutives sont séparées de 150 ms à 100 bpm et de 105 ms
  // à 142, et un seuil fixe garderait les unes en supprimant les autres.
  const ecartMin = dureeSubdivision(auto ? 200 : bpm, subdivision) * 0.9;

  // On cherche la marge qui approche le mieux la densité visée, plutôt que d'en
  // imposer une : voir le commentaire de `DENSITE_VISEE`.
  let onsets = [];
  let marge = MARGES[0];
  let meilleurEcart = Infinity;
  for (const essai of MARGES) {
    const trouves = detecterOnsets(flux, { marge: essai, ecartMin });
    const ecart = Math.abs(trouves.length / duree - DENSITE_VISEE);
    if (ecart < meilleurEcart) {
      meilleurEcart = ecart;
      onsets = trouves;
      marge = essai;
    }
  }

  // On cherche le tempo au lieu de croire celui qu'on nous donne : le catalogue
  // annonçait 142 pour un morceau qui est à 143, et ce point d'écart faisait
  // tomber l'accord de 99,8 % à 68 %.
  const tempo = auto
    ? chercherTempoLibre(onsets, subdivision, min)
    : chercherTempo(onsets, bpm, subdivision);

  return { subdivision, onsets, marge, tempo };
}

let meilleur = null;
for (const s of SUBDIVISIONS) {
  const essai = tenter(s);
  console.log(`  grille ${essai.subdivision}   ${essai.tempo.bpm} bpm, `
    + `${essai.onsets.length} attaques, accord ${(essai.tempo.accord * 100).toFixed(1)} %`);
  if (meilleur === null || essai.tempo.accord > meilleur.tempo.accord + 0.01) meilleur = essai;
}

const { subdivision, onsets, marge, tempo } = meilleur;
const calage = { offset: tempo.offset, accord: tempo.accord };
console.log(`\n  attaques   ${onsets.length}  (${(onsets.length / duree).toFixed(1)} par seconde, `
  + `marge ${marge})`);
console.log(`  tempo      ${tempo.bpm} bpm`
  + `${auto ? ' (cherché à l\'aveugle)' : tempo.bpm !== bpm ? ` (annoncé ${bpm})` : ''}, `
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

// `--sortie` sert aux cartes locales, qui vivent dans un dossier ignoré par
// git : le catalogue publié et le répertoire personnel ne se mélangent pas.
const iSortie = reste.indexOf('--sortie');
const sortie = iSortie >= 0
  ? reste[iSortie + 1]
  : `packages/client/public/cartes/${id}.json`;
// L'écriture passe par le moteur : le format vivait auparavant en trois copies
// — ici, dans le client, et dans le fil d'analyse du navigateur — dont aucune
// ne se savait liée aux autres.
writeFileSync(sortie, `${JSON.stringify(ecrireCarteJSON({
  id,
  titre: titre ?? null,
  tempoBpm: tempo.bpm,
  subdivision,
  offset: calage.offset,
  duree,
  accord: calage.accord,
  ecrite: false,
  difficulte: null,
  notes,
}), null, 0)}\n`);

console.log(`\n  → ${sortie}\n`);
