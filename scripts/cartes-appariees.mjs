#!/usr/bin/env node
/**
 * Prépare les cartes du répertoire personnel pour le paquet livré.
 *
 * ─── CE QUI MONTE, ET CE QUI NE MONTE PAS ───────────────────────────────────
 *
 * Monte : les cartes de `_local/` — des instants, des hauteurs et des forces.
 * Quinze mégaoctets qui ne sonnent pas, et qui sont le travail d'analyse fait
 * ici.
 *
 * Ne monte pas, et ne montera pas : `_AUDIO/`. Les fichiers appartiennent à
 * ceux qui les ont publiés ; les mettre sur une page publique serait les
 * rediffuser. Ce script ne lit même pas ce dossier — il n'a que faire du son.
 *
 * ─── L'INDEX NE NOMME RIEN ──────────────────────────────────────────────────
 *
 * Chaque carte est écrite sous l'**empreinte** du nom de fichier d'origine, et
 * l'index ne retient que cette empreinte et une durée. Ni titre, ni recueil, ni
 * chemin. Livrer les titres en clair reviendrait à publier la table des
 * matières de bandes-son commerciales : sans intérêt pour le jeu, et une
 * invitation à des ennuis qu'on peut simplement ne pas provoquer.
 *
 * Le joueur qui apporte son fichier en a le nom sous la main — c'est ce nom-là
 * qui s'affiche, et il vient de chez lui.
 *
 * Usage :
 *   node scripts/cartes-appariees.mjs
 */

import {
  existsSync, mkdirSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';

import { empreinteDe } from '../packages/engine/dist/index.js';

const CARTES = '_local';
const INDEX_SOURCE = `${CARTES}/index.json`;
const SORTIE = 'packages/client/public/appariement';

/*
 * Un dépôt fraîchement cloné n'a pas de `_local/` : personne n'y a déposé de
 * musique, donc il n'y a rien à apparier. Ce n'est pas une erreur, et le build
 * ne doit pas s'arrêter pour ça — le rayon « 持ち込み » retombe simplement sur
 * l'analyse à la volée, comme avant.
 */
if (!existsSync(INDEX_SOURCE)) {
  console.log(`\n  ${INDEX_SOURCE} absent — aucune carte à apparier, on continue.\n`);
  process.exit(0);
}

const { morceaux } = JSON.parse(readFileSync(INDEX_SOURCE, 'utf8'));

// Reparti de zéro : une carte retirée de `_local/` doit disparaître du paquet,
// et un dossier qui ne fait que grossir finirait par livrer des cartes dont
// plus rien ne parle.
rmSync(SORTIE, { recursive: true, force: true });
mkdirSync(SORTIE, { recursive: true });

const entrees = [];
const collisions = [];
const vues = new Map();

for (const m of morceaux) {
  const chemin = `${CARTES}/${m.id}.json`;
  if (!existsSync(chemin)) continue;

  // `m.fichier` est le chemin servi, encodé pour l'URL. On veut le nom du
  // fichier tel qu'il est sur le disque : c'est lui que le joueur apportera.
  const nom = basename(decodeURIComponent(m.fichier));
  const empreinte = empreinteDe(nom);

  const dejaVu = vues.get(empreinte);
  if (dejaVu !== undefined && Math.abs(dejaVu.duree - m.duree) < 0.35) {
    // Deux entrées que l'appariement ne saurait pas départager : on garde la
    // première et on le dit, plutôt que d'en livrer une au hasard.
    collisions.push(`${nom} ↔ ${dejaVu.nom}`);
    continue;
  }
  vues.set(empreinte, { nom, duree: m.duree });

  const carte = JSON.parse(readFileSync(chemin, 'utf8'));

  // La carte livrée ne porte ni titre ni identifiant : ils viendraient du
  // fichier du joueur, et les écrire ici les publierait pour rien.
  writeFileSync(join(SORTIE, `${empreinte}.json`), JSON.stringify({
    tempoBpm: carte.tempoBpm,
    subdivision: carte.subdivision,
    offset: carte.offset,
    duree: carte.duree,
    notes: carte.notes,
  }));

  entrees.push({ e: empreinte, d: Number(m.duree.toFixed(3)) });
}

entrees.sort((a, b) => (a.e < b.e ? -1 : 1));
writeFileSync(join(SORTIE, 'index.json'), JSON.stringify({ entrees }));

const poids = entrees.length === 0 ? 0
  : Math.round(entrees.reduce((t, e) => t
    + readFileSync(join(SORTIE, `${e.e}.json`)).length, 0) / 1024);

console.log(`\n  ${entrees.length} cartes appariables → ${SORTIE} (${poids} Ko)`);
console.log('  aucun octet d’audio : ce script ne lit pas _AUDIO/');
if (collisions.length > 0) {
  console.log(`  ${collisions.length} écartée(s), indistinguables :`);
  for (const c of collisions.slice(0, 8)) console.log(`    · ${c}`);
  if (collisions.length > 8) console.log(`    … et ${collisions.length - 8} autres`);
}
console.log();
