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

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { REPERTOIRE, dureeDe } from '../packages/engine/dist/index.js';

/**
 * Budget du premier écran, en kilo-octets bruts.
 *
 * Passé de 320 à 336 le jour où le catalogue est passé de douze à vingt-huit
 * bandes. Ce n'est pas du gras : seize étiquettes et quarante-huit niveaux, soit
 * quatre kilo-octets de **contenu** qu'on ne peut pas comprimer davantage. Le
 * reste — le format de carte partagé, le bouton d'édition — pèse le prix de ce
 * qu'il fait.
 *
 * Relever un budget parce qu'on le dépasse est une pente savonneuse, alors la
 * règle : au prochain dépassement, ce ne sont plus les étiquettes qui montent
 * mais elles qui **sortent** du paquet, rejoindre les cartes dans `public/`.
 * Le chargement de l'accueil coûterait une requête, ce qui est encore trop cher
 * aujourd'hui pour vingt-huit lignes, et ne le sera plus pour soixante.
 */
const BUDGET_KO = 336;

let fautes = 0;
const dire = (ok, texte) => {
  console.log(`  ${ok ? 'ok   ' : 'ÉCHEC'} ${texte}`);
  if (!ok) fautes += 1;
};

console.log('\ncheck:morceaux — le répertoire, depuis le paquet construit\n');

dire(REPERTOIRE.length >= 3, `au moins trois partitions — ${REPERTOIRE.length}`);

let secondes = 0;
for (const m of REPERTOIRE) {
  const duree = dureeDe(m);
  secondes += duree;
  const notes = m.melodie.notes.length;
  console.log(`  · ${m.titre.padEnd(12)} ${m.tempoBpm} bpm  ${duree.toFixed(0).padStart(3)} s  `
    + `${String(notes).padStart(3)} notes de mélodie`);
}
dire(secondes > 120, `plus de deux minutes de musique en tout — ${secondes.toFixed(0)} s`);

// ─── Le poids du premier écran ───────────────────────────────────────────────
//
// Le jeu a deux répertoires : des partitions, qui ne pèsent rien parce qu'elles
// sont jouées par un synthétiseur, et des enregistrements, qui pèsent ce que
// pèse de la musique. Ce qui compte n'est donc plus « zéro octet d'audio » mais
// **où** cet audio se trouve : dans le paquet servi à l'ouverture de la page, ou
// à côté, allé chercher au moment où le joueur choisit une bande.

const dist = 'packages/client/dist';

/** Les fichiers du premier écran : ceux d'`index.html`, et leurs imports statiques. */
const premiers = new Set();
try {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const file = [...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  while (file.length > 0) {
    const nom = file.pop();
    if (premiers.has(nom)) continue;
    premiers.add(nom);
    if (!nom.endsWith('.js')) continue;
    const code = readFileSync(join(dist, 'assets', nom), 'utf8');
    // `import{a}from"./x.js"` ou `import"./x.js"` — jamais `import("./x.js")`.
    for (const m of code.matchAll(/import\s*(?:\{[^}]*\}\s*from\s*|[\w$*][\w$*\s,]*from\s*)?["']\.\/([^"']+\.js)["']/g)) file.push(m[1]);
  }
} catch {
  console.log('  (dist absent : lancer `npm run build` avant)');
  process.exit(1);
}
let premierEcran = 0;
let audio = 0;
let cartes = 0;
let differe = 0;

const parcourir = (dossier) => {
  for (const f of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, f.name);
    if (f.isDirectory()) { parcourir(chemin); continue; }
    const poids = statSync(chemin).size;
    if (/\.(mp3|ogg|wav|m4a|flac)$/i.test(f.name)) audio += poids;
    else if (chemin.includes('/cartes/')) cartes += poids;
    // Ce qui n'est construit qu'à la demande ne se compte pas dans le premier
    // écran : le fil d'analyse n'existe que si l'on apporte un fichier,
    // l'éditeur que si l'on veut écrire une carte, la piste qu'au lancement.
    //
    // Rien n'est deviné d'après le nom : le premier écran, c'est ce que
    // `index.html` demande, plus tout ce que ces fichiers importent
    // **statiquement**, de proche en proche. Un chunk qui grossirait sans être
    // vraiment différé se voit donc forcément.
    else if (/\.(js|css)$/.test(f.name)) {
      if (premiers.has(f.name)) premierEcran += poids;
      else differe += poids;
    }
    // Les polices sont demandées par la feuille de style, donc après le premier
    // octet utile : elles ne comptent pas dans ce budget-là.
  }
};

try {
  parcourir(dist);
} catch {
  console.log('  (dist absent : lancer `npm run build` avant)');
  process.exit(1);
}

const ko = (o) => (o / 1024).toFixed(1);

dire(premierEcran / 1024 < BUDGET_KO,
  `le premier écran tient dans ${BUDGET_KO} Ko — ${ko(premierEcran)} Ko`);
dire(audio > 0, `les bandes sont bien livrées — ${(audio / 1024 / 1024).toFixed(1)} Mo`);
dire(differe > 0, `le fil d'analyse et les écrans à la demande restent hors du paquet — ${ko(differe)} Ko`);
dire(cartes > 0, `les cartes de notes sont hors du paquet — ${ko(cartes)} Ko`);

// ─── L'appariement livre des cartes, pas un catalogue ────────────────────────
//
// Les cartes du répertoire personnel montent dans le paquet ; la musique dont
// elles viennent, non, et leurs titres non plus. La règle est facile à briser
// sans le vouloir — il suffirait qu'une version de `cartes-appariees.mjs`
// recopie le champ `titre` « pour déboguer » — donc on la vérifie plutôt que de
// la répéter.
//
// Deux choses regardées : aucun idéogramme ni kana nulle part (ces titres-là
// sont japonais, c'est la trace la plus sûre), et l'index ne porte que les deux
// clés qu'il doit porter.

const APPARIEMENT = join(dist, 'appariement');
if (existsSync(APPARIEMENT)) {
  const CJK = /[぀-ヿ㐀-䶿一-鿿]/;
  const fichiers = readdirSync(APPARIEMENT);
  const bavards = fichiers.filter(
    (f) => CJK.test(readFileSync(join(APPARIEMENT, f), 'utf8')),
  );
  dire(bavards.length === 0,
    `l'appariement ne nomme aucun morceau — ${fichiers.length - 1} cartes muettes`
    + (bavards.length > 0 ? ` (${bavards.slice(0, 3).join(', ')})` : ''));

  const { entrees } = JSON.parse(readFileSync(join(APPARIEMENT, 'index.json'), 'utf8'));
  const clefs = new Set(entrees.flatMap((e) => Object.keys(e)));
  dire([...clefs].every((c) => c === 'e' || c === 'd'),
    `l'index ne porte qu'empreinte et durée — ${[...clefs].sort().join(', ')}`);
}

console.log(
  `\n  ${secondes.toFixed(0)} secondes de musique synthétisée pour 0 octet d'audio,\n`
  + `  et ${(audio / 1024 / 1024).toFixed(1)} Mo de bandes qui n'arrivent qu'au lancement.\n`,
);

process.exit(fautes === 0 ? 0 : 1);
