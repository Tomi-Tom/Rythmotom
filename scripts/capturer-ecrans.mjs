#!/usr/bin/env node
/**
 * Joue une partie entière, au clavier, et capture les trois formats.
 *
 * Trois instants par format — l'accueil, la partie en cours, le résultat — et
 * une partie qui va vraiment jusqu'à l'écran de fin : c'est la seule
 * vérification de ce dépôt qui fasse tourner le jeu dans un vrai navigateur,
 * avec sa boucle audio, son rendu canvas et ses animations. Les 254 tests
 * unitaires montent des composants dans jsdom, où il n'y a ni `AudioContext`
 * qui avance ni `requestAnimationFrame` qui dessine : une partie peut y passer
 * verte et lever une exception dès la première frame réelle.
 *
 *     npm run dev &
 *     node scripts/capturer-ecrans.mjs [adresse] [dossier]
 *
 * ─── CE QU'ON REGARDE SUR LES IMAGES ────────────────────────────────────────
 *
 * L'accueil doit montrer les deux colonnes du desktop (tâche 5.3) et la seule
 * colonne du téléphone ; l'écran de jeu, la piste qui défile avec son bandeau
 * vidé et sa barre de progression (tâche 5.5) ; le résultat, le cadre commun
 * `<EcranFin>` avec le rang pour verdict (tâche 3.4).
 *
 * ─── POURQUOI JPEG, ET POURQUOI `docs/refonte/` ─────────────────────────────
 *
 * Le fond du jeu est un dégradé grainé plein écran, que le PNG paie au prix
 * fort sans qu'aucun des défauts qu'on vient chercher — une colonne qui tombe,
 * un mot coupé, un bandeau qui déborde — se joue au pixel près. En JPEG 82 les
 * neuf images tiennent en 650 Ko. Elles vont dans `docs/refonte/captures/`, à
 * côté du plan qui les demande et comme celles du hub : une preuve datée qu'on
 * relit, pas un dossier de travail qui traîne à la racine de ce dépôt et qu'il
 * faudrait penser à ignorer.
 *
 * ─── LE HASARD DES FRAPPES ──────────────────────────────────────────────────
 *
 * L'automate tape les quatre touches en rond, sans se soucier des notes. Ce
 * n'est pas une mesure de précision — ce serait un autre travail, avec la carte
 * en main — mais la preuve que la partie se déroule de bout en bout : la piste
 * défile, les jugements tombent, la série se casse, l'écran de fin arrive. Le
 * score obtenu est mauvais, et c'est sans importance.
 */
import { mkdir, rm } from 'node:fs/promises';

import { chromium, devices } from 'playwright';

const ADRESSE = process.argv[2] ?? 'http://localhost:5181';
const DOSSIER = process.argv[3] ?? 'docs/refonte/captures';
const QUALITE = 82;

/** Les quatre voies au clavier, dans l'ordre où `Jeu.tsx` les lit. */
const TOUCHES = ['d', 'f', 'j', 'k'];

/**
 * De quoi finir le plus long des morceaux, et pas davantage.
 *
 * `npm run check:duree` mesure 56 s pour la combinaison la plus longue,
 * décompte compris. Quatre-vingt-dix secondes laissent la marge d'une machine
 * chargée ; au-delà, c'est que la partie est bloquée, et l'automate doit le
 * dire plutôt que d'attendre indéfiniment.
 */
const BUDGET = 90_000;

/**
 * Quand poser la capture « en cours de partie », après le clic sur LANCER.
 *
 * Six secondes — le premier chiffre essayé — donnaient une piste vide : sur
 * Veilleuse, 2,5 s de décompte puis quatre mesures silencieuses repoussent la
 * première note à ~11 s, et l'image ne montrait qu'un fond. À quinze secondes,
 * les notes défilent et les frappes de l'automate ont déjà laissé leurs
 * jugements — c'est l'écran de jeu qu'on veut relire, pas son antichambre.
 */
const INSTANT_JEU = 15_000;

/**
 * Le 404 de `/cartes-locales/index.json` est attendu.
 *
 * Le répertoire personnel n'existe que sur la machine qui l'a fabriqué ;
 * `App.tsx` interroge l'adresse et se passe de réponse. Le comportement est
 * documenté dans le code et dans le plan (« ne pas le silencer »), donc on ne
 * le compte pas comme une erreur — mais on ne se contente pas non plus
 * d'ignorer *toutes* les erreurs réseau, sinon la vérification ne vérifie plus
 * rien.
 *
 * Il apparaît deux fois par page : `<StrictMode>` monte l'application deux fois
 * en développement, donc l'effet qui interroge le répertoire part deux fois.
 * C'est l'adresse qu'on reconnaît, pas le message — celui du navigateur ne dit
 * que « Failed to load resource », sans dire laquelle.
 */
const ATTENDUE = /cartes-locales\/index\.json/;

const FORMATS = [
  { nom: 'desktop', viewport: { width: 1280, height: 800 } },
  { nom: 'tablette', viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true },
  { nom: 'mobile', ...devices['iPhone 13'] },
];

const gris = (s) => `\x1b[90m${s}\x1b[0m`;

await rm(DOSSIER, { recursive: true, force: true });
await mkdir(DOSSIER, { recursive: true });

const navigateur = await chromium.launch();
const fautes = [];
let prises = 0;

for (const format of FORMATS) {
  const { nom, ...contexte } = format;
  const ctx = await navigateur.newContext(contexte);
  const page = await ctx.newPage();

  /*
   * Les deux écoutes sont posées avant la première navigation : une exception
   * levée au montage de l'application est exactement celle qu'on cherche, et
   * l'attacher après le premier clic la laisserait passer.
   */
  page.on('pageerror', (e) => fautes.push(`${nom} : exception — ${String(e)}`));
  page.on('console', (m) => {
    const source = m.location().url ?? '';
    if (m.type() === 'error' && !ATTENDUE.test(source)) {
      fautes.push(`${nom} : console — ${m.text()}${source === '' ? '' : ` (${source})`}`);
    }
  });

  await page.goto(ADRESSE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /lancer/i }).waitFor();
  const capturer = async (instant) => {
    const fichier = `${DOSSIER}/${nom}-${instant}.jpg`;
    await page.screenshot({ path: fichier, type: 'jpeg', quality: QUALITE });
    prises += 1;
    console.log(gris(`  ${fichier}`));
  };
  await capturer('accueil');

  // Veilleuse en facile, la sélection d'ouverture du menu.
  await page.getByRole('button', { name: /lancer/i }).click();
  const depart = Date.now();

  const fin = page.getByText(/% de précision/i);
  let enCoursPris = false;
  while (await fin.count() === 0) {
    const ecoule = Date.now() - depart;
    if (ecoule > BUDGET) {
      fautes.push(`${nom} : la partie n'a pas atteint l'écran de fin en ${BUDGET / 1000} s`);
      break;
    }
    if (!enCoursPris && ecoule >= INSTANT_JEU) {
      await capturer('jeu');
      enCoursPris = true;
    }
    await page.keyboard.press(TOUCHES[Math.floor(Math.random() * TOUCHES.length)]);
    await page.waitForTimeout(120);
  }
  if (!enCoursPris) {
    fautes.push(`${nom} : la partie s'est terminée avant ${INSTANT_JEU / 1000} s — rien à capturer en jeu`);
  }
  // L'écran de fin entre en animation ; on le laisse se poser avant l'image.
  await page.waitForTimeout(1_200);
  await capturer('resultat');

  await ctx.close();
}

await navigateur.close();

if (fautes.length > 0) {
  console.error(`\n${fautes.length} faute(s) :`);
  for (const f of fautes) console.error(`  ${f}`);
  process.exitCode = 1;
} else {
  console.log(`\n${prises} captures dans ${DOSSIER}/ — les regarder, pas les compter.`);
}
