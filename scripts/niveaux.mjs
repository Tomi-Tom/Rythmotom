#!/usr/bin/env node
/**
 * Calcule le niveau de chaque bande, et l'écrit dans un fichier du client.
 *
 * ─── POURQUOI PRÉCALCULER ───────────────────────────────────────────────────
 *
 * Le niveau se déduit de la carte taillée, et les cartes vivent hors du paquet :
 * elles ne sont allées chercher qu'au lancement d'un morceau. Les calculer à
 * l'ouverture du menu obligerait à télécharger les douze cartes — trois cents
 * kilo-octets — pour afficher trente-six chiffres.
 *
 * Trente-six chiffres, en revanche, pèsent quelques centaines d'octets. On les
 * range donc dans le paquet, et l'on regénère ce fichier quand un réglage de
 * `repartirPiste` change. Le script `check-niveaux.mjs` vérifie qu'on ne l'a pas
 * oublié.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

import { DIFFICULTES, niveauDe, repartirPiste } from '../packages/engine/dist/index.js';

const CARTES = 'packages/client/public/cartes';
const SORTIE = 'packages/client/src/pistes/niveaux.ts';

/** Relit une carte du disque et lui redonne la forme que le moteur attend. */
export function lireCarte(chemin) {
  const brut = JSON.parse(readFileSync(chemin, 'utf8'));
  return {
    ...brut,
    notes: brut.notes.map((n) => ({
      instant: n.i,
      pas: n.p,
      voie: n.v,
      fin: n.f ?? n.i,
      tenue: n.f !== undefined,
      force: n.force,
    })),
  };
}

const ids = readdirSync(CARTES)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace(/\.json$/, ''))
  .sort();

const lignes = [];
for (const id of ids) {
  const carte = lireCarte(`${CARTES}/${id}.json`);
  const niveaux = DIFFICULTES.map((d) => niveauDe(repartirPiste(carte, d), carte.duree));
  lignes.push(`  '${id}': [${niveaux.join(', ')}],`);
  console.log(`  ${id.padEnd(20)} ${niveaux.map((n) => String(n).padStart(2)).join(' / ')}`);
}

const fichier = `/**
 * Le niveau de chaque bande, par difficulté.
 *
 * **Fichier engendré par \`scripts/niveaux.mjs\`. Ne pas le modifier à la main :
 * il serait réécrit, et l'écart ne se verrait qu'au prochain regard.**
 *
 * Il existe parce que le niveau se déduit de la carte taillée, et que les cartes
 * vivent hors du paquet — les calculer à l'ouverture du menu ferait télécharger
 * trois cents kilo-octets pour afficher trente-six chiffres.
 */

import { DIFFICULTES, type Difficulte } from '@rythmotom/engine';

/** Dans l'ordre de \`DIFFICULTES\` : facile, normal, difficile. */
const NIVEAUX: Readonly<Record<string, readonly number[]>> = {
${lignes.join('\n')}
};

/** Le niveau d'une bande, ou \`null\` si on ne l'a pas calculé. */
export function niveauDeBande(id: string, difficulte: Difficulte): number | null {
  const rang = DIFFICULTES.indexOf(difficulte);
  return NIVEAUX[id]?.[rang] ?? null;
}
`;

writeFileSync(SORTIE, fichier);
console.log(`\n  → ${SORTIE}\n`);
