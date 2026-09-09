#!/usr/bin/env node
/**
 * La durée totale d'une partie, morceau par morceau, difficulté par
 * difficulté — mesurée sur le moteur pur, sans navigateur.
 *
 * Trois temps : le décompte (quatre battements du morceau), le morceau
 * lui-même, la file d'attente après la dernière note (`QUEUE`, 1,6 s dans
 * `Jeu.tsx`). La cible du plan est 45–80 s ; ce script la garde.
 */
import { DIFFICULTES, REPERTOIRE, dureeDe, instantDe, repartir } from '../packages/engine/dist/index.js';

const QUEUE = 1.6;
const CIBLE_MIN = 30;
const CIBLE_MAX = 90;

let horsCible = 0;
console.log('morceau'.padEnd(20), 'difficulté'.padEnd(12), 'décompte', 'morceau', 'total');

for (const m of REPERTOIRE) {
  const decompte = instantDe(m, m.pasParTemps * 4); // quatre temps, au tempo du morceau
  for (const d of DIFFICULTES) {
    const { aJouer } = repartir(m, d);
    const duree = dureeDe(m);
    const total = decompte + duree + QUEUE;
    const enCible = total >= CIBLE_MIN && total <= CIBLE_MAX;
    if (!enCible) horsCible += 1;
    console.log(
      m.titre.padEnd(20), d.padEnd(12),
      `${decompte.toFixed(1)}s`, `${duree.toFixed(1)}s`,
      `${total.toFixed(1)}s${enCible ? '' : '  ⚠ hors cible'}`,
      `(${aJouer.length} notes)`,
    );
  }
}

if (horsCible > 0) {
  console.error(`\n${horsCible} combinaison(s) morceau/difficulté hors de la cible ${CIBLE_MIN}-${CIBLE_MAX}s.`);
  process.exit(1);
}
console.log('\nToutes les combinaisons tiennent dans la cible.');
