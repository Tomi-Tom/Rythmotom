/**
 * L'accueil, présenté comme le panneau d'un appareil de mesure.
 *
 * ─── POURQUOI CETTE FORME-LÀ ────────────────────────────────────────────────
 *
 * Ce jeu mesure une précision à la milliseconde, affiche l'onde réellement
 * produite, et demande à l'utilisateur de calibrer la latence de son matériel
 * avant de commencer. C'est un **instrument**, pas une borne d'arcade — et le
 * décor le dit : plaque sérigraphiée, sélecteur cranté, vumètre, chiffres en
 * chasse fixe, grain de phosphore.
 *
 * Le hub de la collection porte déjà le néon et la cartouche PS1 ; refaire ça
 * ici donnerait deux fois la même chose, et surtout ne dirait rien du jeu.
 *
 * ─── LES DEUX RÉPERTOIRES SONT PRÉSENTÉS COMME DEUX SUPPORTS ────────────────
 *
 * La synthèse et les enregistrements ne se jouent pas pareil, et le menu ne les
 * mélange pas. **Générateur interne** : les morceaux dont le joueur tient la
 * mélodie, et dont une note ratée ne sonne pas. **Bande** : les enregistrements,
 * où rater assourdit la musique. Le joueur doit savoir laquelle il prend, parce
 * que la règle du jeu change avec le support.
 */

import {
  DIFFICULTE, DIFFICULTES, REPERTOIRE, TIMBRE, dureeDe as dureeMorceau, repartir,
  type Difficulte,
} from '@rythmotom/engine';

import { ENREGISTREMENTS, LICENCES } from '../pistes/index.js';
import {
  couleurDe, dureeDe, epreuveEnregistree, epreuveSynthese, idDe, sousTitreDe,
  titreDe, type Epreuve,
} from '../lib/epreuve.js';
import { cleRecord, type Reglages } from '../lib/reglages.js';

const PART: Readonly<Record<Difficulte, string>> = {
  [DIFFICULTE.FACILE]: 'les temps',
  [DIFFICULTE.NORMAL]: 'temps et demi-temps',
  [DIFFICULTE.DIFFICILE]: 'tout',
};

const minutes = (s: number): string =>
  `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

interface Props {
  readonly reglages: Reglages;
  readonly epreuve: Epreuve;
  readonly difficulte: Difficulte;
  readonly onEpreuve: (e: Epreuve) => void;
  readonly onDifficulte: (d: Difficulte) => void;
  readonly onJouer: () => void;
  readonly onCalibrer: () => void;
  readonly onReglage: (r: Partial<Reglages>) => void;
}

/** Une petite onde dessinée, propre à chaque support. */
function Vignette({ sorte, couleur }: { sorte: 'synthese' | 'voix' | 'bande'; couleur: string }) {
  return (
    <svg className="bande__onde" viewBox="0 0 64 20" aria-hidden="true">
      {sorte === 'voix' ? (
        // Une sinusoïde qui ondule : c'est un vibrato, donc quelqu'un qui
        // chante. Aucun autre morceau du rayon n'a cette allure.
        <path
          d="M0 10 Q4 3 8 10 T16 10 T24 10 T32 10 T40 10 T48 10 T56 10 T64 10"
          fill="none" stroke={couleur} strokeWidth="2"
        />
      ) : sorte === 'synthese' ? (
        // Un carré parfait : c'est un oscillateur, et il se voit.
        <path
          d="M0 16 L8 16 L8 4 L20 4 L20 16 L32 16 L32 4 L44 4 L44 16 L56 16 L56 4 L64 4"
          fill="none" stroke={couleur} strokeWidth="2"
        />
      ) : (
        // Une forme d'onde irrégulière : c'est un enregistrement.
        <path
          d="M0 10 L4 6 L8 13 L12 3 L16 11 L20 8 L24 15 L28 5 L32 12 L36 7 L40 14 L44 4 L48 11 L52 9 L56 13 L60 6 L64 10"
          fill="none" stroke={couleur} strokeWidth="1.6"
        />
      )}
    </svg>
  );
}

export function Accueil({
  reglages, epreuve, difficulte, onEpreuve, onDifficulte, onJouer, onCalibrer, onReglage,
}: Props) {
  const record = reglages.records[cleRecord(idDe(epreuve), difficulte)];
  // Le compte n'est connu que pour les partitions : la carte d'un
  // enregistrement n'est allée chercher qu'au lancement, et l'afficher ici
  // obligerait à télécharger les trois pour ouvrir le menu.
  const combien = epreuve.sorte === 'synthese'
    ? repartir(epreuve.morceau, difficulte).aJouer.length
    : null;
  const cale = reglages.calibration.retenues > 0;
  const teinte = couleurDe(epreuve);

  const carte = (e: Epreuve, sorte: 'synthese' | 'voix' | 'bande') => {
    const choisi = idDe(e) === idDe(epreuve);
    const couleur = couleurDe(e);
    return (
      <li key={idDe(e)}>
        <button
          type="button"
          className={`bande ${choisi ? 'bande--choisie' : ''}`}
          style={{ ['--teinte' as string]: couleur }}
          onClick={() => onEpreuve(e)}
          aria-pressed={choisi}
        >
          <span className="bande__tranche" aria-hidden="true" />
          <span className="bande__corps">
            <span className="bande__titre">{titreDe(e)}</span>
            <span className="bande__sous">{sousTitreDe(e)}</span>
          </span>
          <span className="bande__droite">
            <Vignette sorte={sorte} couleur={couleur} />
            <span className="bande__duree">{minutes(dureeDe(e))}</span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <section className="ecran panneau">
      {/* ── L'enseigne ──────────────────────────────────────────────────── */}
      <header className="enseigne">
        <div className="enseigne__haut">
          <p className="enseigne__kana" lang="ja">リズモトム</p>
          <span className="enseigne__etat">
            <span className={`del ${cale ? 'del--verte' : 'del--ambre'}`} aria-hidden="true" />
            <span className="del__texte mono">{cale ? 'calé' : 'à caler'}</span>
          </span>
        </div>
        <h1 className="enseigne__nom">
          Rythmo<span>tom</span>
        </h1>
        <p className="enseigne__genre">
          <span lang="ja">音ゲー</span> · jeu de rythme · <span className="mono">TBP-010</span>
        </p>
      </header>

      <p className="devise">
        L’accompagnement tourne tout seul.
        <strong> La mélodie n’existe que si vous la jouez.</strong>
      </p>

      {/* ── Répertoire 1 : ce que la machine fabrique ──────────────────── */}
      <section className="rayon">
        <h2 className="rayon__titre">
          <span className="rayon__num" lang="ja">内蔵音源</span>
          Générateur interne
          <span className="rayon__note">une note ratée ne sonne pas</span>
        </h2>
        <ul className="rayon__liste">
          {REPERTOIRE.map((m) => carte(epreuveSynthese(m),
            m.melodie.timbre === TIMBRE.VOIX ? 'voix' : 'synthese'))}
        </ul>
      </section>

      {/* ── Répertoire 2 : ce qu'on a mis sur la platine ───────────────── */}
      <section className="rayon">
        <h2 className="rayon__titre">
          <span className="rayon__num" lang="ja">録音</span>
          Bandes
          <span className="rayon__note">rater assourdit la musique</span>
        </h2>
        <ul className="rayon__liste">
          {ENREGISTREMENTS.map((p) => carte(epreuveEnregistree(p), 'bande'))}
        </ul>
        {/*
          Les crédits, en toutes lettres.

          C'est la contrepartie des licences CC-BY, et elle ne se cache pas au
          fond d'un fichier. Les CC0 y figurent aussi, bien que rien ne l'exige :
          on ne prend pas le travail de quelqu'un sans dire son nom.
        */}
        <ul className="credits">
          {LICENCES.map((l) => (
            <li key={l.auteur} className="credits__ligne">
              <span className="credits__auteur">{l.auteur}</span>
              <span className="credits__source">{l.source}</span>
              <a
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                className="credit__lien"
              >
                {l.nom}
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Le sélecteur cranté ────────────────────────────────────────── */}
      <section className="selecteur" style={{ ['--teinte' as string]: teinte }}>
        <h2 className="selecteur__titre">
          <span lang="ja">難易度</span> Votre part
        </h2>
        <div className="selecteur__crans" role="group" aria-label="Difficulté">
          {DIFFICULTES.map((d) => (
            <button
              key={d}
              type="button"
              className={`cran ${d === difficulte ? 'cran--actif' : ''}`}
              onClick={() => onDifficulte(d)}
              aria-pressed={d === difficulte}
            >
              <span className="cran__nom">{d}</span>
              <span className="cran__detail">{PART[d]}</span>
            </button>
          ))}
        </div>
        <p className="selecteur__lecture mono">
          {combien !== null ? (
            <>
              <span className="selecteur__valeur">{combien}</span> notes ·{' '}
              {difficulte === DIFFICULTE.DIFFICILE
                ? 'la machine se tait'
                : 'la machine joue le reste'}
            </>
          ) : (
            <>densité {PART[difficulte]} · la bande ne change pas</>
          )}
        </p>
      </section>

      <button type="button" className="depart" style={{ ['--teinte' as string]: teinte }} onClick={onJouer}>
        <span className="depart__kana" lang="ja" aria-hidden="true">開始</span>
        <span className="depart__mot">Lancer</span>
        {record !== undefined && (
          <span className="depart__record mono">
            {record.rang} · {record.points.toLocaleString('fr-FR')}
          </span>
        )}
      </button>

      {/* ── Les réglages, comme des potentiomètres ─────────────────────── */}
      <section className="reglages">
        <button
          type="button"
          className={`calibrer ${cale ? '' : 'calibrer--urgent'}`}
          onClick={onCalibrer}
        >
          <span>Latence</span>
          <span className="mono">
            {cale ? `${Math.round(reglages.calibration.decalage * 1000)} ms` : 'à mesurer'}
          </span>
        </button>

        <label className="potard">
          <span className="potard__nom">Défilement</span>
          <input
            type="range" min={0.7} max={3} step={0.1}
            value={reglages.anticipation}
            onChange={(e) => onReglage({ anticipation: Number(e.target.value) })}
          />
          <output className="mono">{reglages.anticipation.toFixed(1)} s</output>
        </label>

        <label className="potard">
          <span className="potard__nom">Niveau</span>
          <input
            type="range" min={0} max={1} step={0.05}
            value={reglages.volume}
            onChange={(e) => onReglage({ volume: Number(e.target.value) })}
          />
          <output className="mono">{Math.round(reglages.volume * 100)}</output>
        </label>
      </section>

      <p className="notice">
        <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd> ou les flèches.
        Au doigt, toute la colonne répond. Les notes longues se <strong>tiennent</strong>.
      </p>
    </section>
  );
}

/** Réexporté pour que `App` n'ait pas à connaître le moteur. */
export const dureeParDefaut = dureeMorceau;
