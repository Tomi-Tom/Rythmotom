import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** La racine du dépôt, deux niveaux au-dessus de `packages/client`. */
const DEPOT = resolve(import.meta.dirname, '../..');

/**
 * Sert le répertoire personnel — et seulement en développement.
 *
 * ─── POURQUOI PAS `public/` ─────────────────────────────────────────────────
 *
 * C'était la première idée, et elle coûtait cher : Vite recopie `public/` en
 * entier dans `dist/` à chaque construction. Avec un gigaoctet et demi de
 * musique déposée, chaque `npm run build` dupliquait tout — build interminable,
 * disque plein, et un `dist/` de 1,8 Go qu'il aurait suffi de déployer par
 * mégarde pour publier ce qui ne doit pas l'être.
 *
 * Ces fichiers restent donc **hors de l'arborescence servie**, et ce plugin les
 * expose à la demande pendant le développement. Le paquet construit n'en a
 * aucune trace : c'est une propriété du montage, pas une consigne qu'on peut
 * oublier d'appliquer.
 *
 * ─── DEUX CHEMINS, DEUX RACINES ─────────────────────────────────────────────
 *
 * `/cartes-locales/…` vient de `_local/`, écrit par `scripts/cartes-locales.mjs`.
 * `/musique-locale/…` vient de `_AUDIO/`, où l'on dépose les fichiers. Les deux
 * sont ignorés par git.
 */
function repertoirePersonnel(): Plugin {
  const racines: Readonly<Record<string, string>> = {
    '/cartes-locales/': join(DEPOT, '_local'),
    '/musique-locale/': join(DEPOT, '_AUDIO'),
  };

  const TYPES: Readonly<Record<string, string>> = {
    '.json': 'application/json',
    '.mp3': 'audio/mpeg',
    '.m4a': 'audio/mp4',
    '.flac': 'audio/flac',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.opus': 'audio/opus',
  };

  return {
    name: 'repertoire-personnel',
    apply: 'serve',
    configureServer(serveur) {
      serveur.middlewares.use((req, res, suivant) => {
        const brut = (req.url ?? '').split('?')[0] ?? '';
        const prefixe = Object.keys(racines).find((p) => brut.startsWith(p));
        if (prefixe === undefined) { suivant(); return; }

        const racine = racines[prefixe] as string;
        const relatif = decodeURIComponent(brut.slice(prefixe.length));
        const chemin = normalize(join(racine, relatif));

        // Aucune sortie de la racine, quoi que demande l'URL : `..` encodé dans
        // un chemin est le premier essai de qui trouve un serveur de fichiers.
        if (!chemin.startsWith(racine) || !existsSync(chemin) || !statSync(chemin).isFile()) {
          res.statusCode = 404;
          res.end();
          return;
        }

        const taille = statSync(chemin).size;
        const type = TYPES[extname(chemin).toLowerCase()] ?? 'application/octet-stream';
        res.setHeader('Content-Type', type);
        res.setHeader('Content-Length', String(taille));
        // Les morceaux durent trois minutes et l'on y saute au tiers : sans
        // `Accept-Ranges`, le navigateur doit tout télécharger avant de pouvoir
        // se placer, et la pré-écoute met plusieurs secondes à démarrer.
        res.setHeader('Accept-Ranges', 'bytes');

        const plage = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
        if (plage !== null) {
          const debut = plage[1] === '' ? 0 : Number(plage[1]);
          const fin = plage[2] === '' ? taille - 1 : Math.min(Number(plage[2]), taille - 1);
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${debut}-${fin}/${taille}`);
          res.setHeader('Content-Length', String(fin - debut + 1));
          createReadStream(chemin, { start: debut, end: fin }).pipe(res);
          return;
        }
        createReadStream(chemin).pipe(res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), repertoirePersonnel()],
  server: { port: 5181 },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    /*
     * `@tombp/arcade` passe par Vite au lieu du résolveur de Node.
     *
     * Le `dist/` publié du paquet écrit ses imports relatifs sans extension
     * (`from './fiches'`), ce que l'ESM de Node refuse — et Vitest laisse par
     * défaut les dépendances à Node. Les faire transformer par Vite, qui sait
     * compléter l'extension, coûte une ligne et évite de forker le paquet
     * pour un défaut de sa configuration TypeScript. À retirer le jour où le
     * paquet publie des imports complets.
     */
    server: { deps: { inline: ['@tombp/arcade'] } },
  },
});
