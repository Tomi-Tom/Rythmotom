#!/usr/bin/env node
/**
 * Fabrique les cartes des morceaux qu'on a déposés dans `_AUDIO/`.
 *
 * ─── CE DOSSIER NE SORT PAS DE LA MACHINE ───────────────────────────────────
 *
 * `_AUDIO/` sert à jouer de la musique qu'on possède mais qu'on n'a pas le
 * droit de republier. Tout ce que ce script produit — cartes et index — est
 * **ignoré par git**, et le jeu ne les charge que s'ils existent. Un dépôt
 * fraîchement cloné n'en sait rien, ce qui est exactement le but.
 *
 * ─── LES MORCEAUX RESTENT ENTIERS, ET À LEUR PLACE ──────────────────────────
 *
 * Le catalogue publié joue des extraits de cent secondes, découpés parce que
 * les originaux duraient trois à quatre minutes. Ici, non : ces morceaux-là
 * font déjà deux minutes, c'est le format pour lequel ils ont été écrits, et
 * les découper doublerait l'espace occupé pour abîmer le résultat. Ils sont
 * servis depuis `_AUDIO/` par un plugin de développement — voir
 * `packages/client/vite.config.ts`.
 *
 * ─── EN PARALLÈLE, PARCE QUE SINON C'EST DEUX HEURES ────────────────────────
 *
 * Analyser un morceau de trois minutes demande une quinzaine de secondes ;
 * quatre cents morceaux à la file, c'est une soirée. On occupe tous les cœurs
 * sauf deux — la machine doit rester utilisable pendant ce temps.
 *
 * Usage :
 *   node scripts/cartes-locales.mjs [--refaire]
 */

import { execFile } from 'node:child_process';

import {
  DIFFICULTES, deplier, niveauDe, repartirPiste,
} from '../packages/engine/dist/index.js';
import { cpus } from 'node:os';
import {
  existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const SOURCE = '_AUDIO';
/*
 * Les cartes vivent **hors de l'arborescence servie**.
 *
 * Les mettre dans `public/` paraissait naturel et coûtait cher : Vite recopie
 * ce dossier en entier dans `dist/` à chaque construction, ce qui dupliquait un
 * gigaoctet et demi de musique — et rendait possible de publier par mégarde ce
 * qui ne doit pas l'être. Un plugin de développement les sert depuis ici ; le
 * paquet construit n'en a aucune trace.
 */
const CARTES = '_local';
const INDEX = `${CARTES}/index.json`;

const AUDIO = /\.(mp3|m4a|flac|wav|ogg|opus)$/i;
const refaire = process.argv.includes('--refaire');

/** Tous les fichiers audio de `_AUDIO`, dossiers compris. */
function trouver(dossier) {
  const trouves = [];
  for (const nom of readdirSync(dossier)) {
    if (nom.startsWith('.')) continue;
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) trouves.push(...trouver(chemin));
    else if (AUDIO.test(nom)) trouves.push(chemin);
  }
  return trouves;
}

/**
 * Un identifiant de fichier, stable et sans surprise dans une URL.
 *
 * Les titres sont en japonais, avec des espaces, des crochets et des signes de
 * ponctuation pleine largeur. On garde le chemin réel pour la lecture — c'est
 * lui qui existe sur le disque — et l'on ne dérive de ce nom qu'une clé courte,
 * pour nommer la carte.
 */
function identifiant(chemin, rang) {
  const nu = chemin.replace(/^.*\//, '').replace(AUDIO, '');
  const ascii = nu.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return `loc-${String(rang).padStart(3, '0')}${ascii === '' ? '' : `-${ascii.slice(0, 28)}`}`;
}

/** Le titre montré au menu : le nom du fichier, sans son extension. */
const titreDe = (chemin) => chemin.replace(/^.*\//, '').replace(AUDIO, '').trim();

/** Le recueil d'où vient le morceau — le dossier qui le contient. */
const recueilDe = (chemin) => {
  const parts = chemin.split('/');
  return parts.length > 2 ? parts[parts.length - 2] : '';
};

/** Les couleurs prêtées, à tour de rôle. */
const COULEURS = [
  '#ff2e88', '#22e8ff', '#7cf59a', '#ffd23f', '#c77dff', '#ff8fd0',
  '#5ce1e6', '#ffa14a', '#9d7bff', '#4ea8ff', '#ff6b3d', '#b6ff7a',
];

if (!existsSync(SOURCE)) {
  console.error(`\n  ${SOURCE}/ n'existe pas — rien à faire.\n`);
  process.exit(0);
}

mkdirSync(CARTES, { recursive: true });

const fichiers = trouver(SOURCE).sort();
console.log(`\ncartes locales — ${fichiers.length} fichiers dans ${SOURCE}/\n`);

const travaux = fichiers.map((chemin, rang) => ({
  chemin,
  id: identifiant(chemin, rang),
  titre: titreDe(chemin),
  recueil: recueilDe(chemin),
  couleur: COULEURS[rang % COULEURS.length],
}));

const aFaire = travaux.filter((t) => refaire || !existsSync(`${CARTES}/${t.id}.json`));
console.log(`  ${aFaire.length} à analyser, ${travaux.length - aFaire.length} déjà faites\n`);

/** Analyse un morceau dans un processus séparé. */
const analyser = (t) => new Promise((resoudre) => {
  execFile('node', [
    'scripts/analyser.mjs', t.chemin, 'auto', t.id, t.titre, '--min', '100',
    '--sortie', `${CARTES}/${t.id}.json`,
  ], { maxBuffer: 1 << 26 }, (erreur) => {
    resoudre({ ...t, ok: erreur === null });
  });
});

// Tous les cœurs sauf deux : la machine doit rester utilisable.
const PARALLELE = Math.max(1, cpus().length - 2);
let suivant = 0;
let faits = 0;
const rates = [];

async function ouvrier() {
  while (suivant < aFaire.length) {
    const t = aFaire[suivant];
    suivant += 1;
    const r = await analyser(t);
    faits += 1;
    if (!r.ok) rates.push(t.titre);
    if (faits % 10 === 0 || faits === aFaire.length) {
      console.log(`  ${faits}/${aFaire.length}  (${rates.length} écartés)`);
    }
  }
}

await Promise.all(Array.from({ length: PARALLELE }, ouvrier));

// ─── L'index : ce que le menu lira ───────────────────────────────────────────
const morceaux = [];
for (const t of travaux) {
  const chemin = `${CARTES}/${t.id}.json`;
  if (!existsSync(chemin)) continue;
  const carte = JSON.parse(readFileSync(chemin, 'utf8'));

  /*
   * Les niveaux sont calculés ici, une fois.
   *
   * Le menu ne peut pas les déduire tout seul : il faudrait charger les quatre
   * cent vingt-huit cartes — plusieurs méga-octets — pour afficher trois
   * chiffres par morceau. Le catalogue publié a la même contrainte et la même
   * réponse, dans `scripts/niveaux.mjs`.
   */
  const piste = { ...carte, notes: carte.notes.map(deplier) };
  const niveaux = DIFFICULTES.map((d) => niveauDe(repartirPiste(piste, d), carte.duree));

  morceaux.push({
    id: t.id,
    titre: t.titre,
    niveaux,
    sousTitre: `${t.recueil} · ${Math.round(carte.tempoBpm)}`,
    // Le chemin réel, encodé : ces noms contiennent des espaces et du japonais.
    fichier: `/musique-locale/${t.chemin.slice(SOURCE.length + 1).split('/').map(encodeURIComponent).join('/')}`,
    couleur: t.couleur,
    tempoBpm: carte.tempoBpm,
    duree: carte.duree,
  });
}

morceaux.sort((a, b) => a.titre.localeCompare(b.titre, 'ja'));
writeFileSync(INDEX, `${JSON.stringify({ morceaux }, null, 0)}\n`);

console.log(`\n  ${morceaux.length} cartes prêtes → ${INDEX}`);
if (rates.length > 0) {
  console.log(`  ${rates.length} écartés (pulsation trop floue) :`);
  for (const r of rates.slice(0, 12)) console.log(`    · ${r}`);
  if (rates.length > 12) console.log(`    … et ${rates.length - 12} autres`);
}
console.log();
