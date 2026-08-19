/**
 * L'accueil, monté comme la sélection d'une borne.
 *
 * ─── CE QUI N'ALLAIT PAS AVANT ──────────────────────────────────────────────
 *
 * Le menu était une **liste**. Deux colonnes de lignes de texte, un sélecteur
 * de difficulté en dessous, un bouton. C'était propre, lisible, et cela ne
 * ressemblait à aucun jeu de rythme — parce qu'aucun n'est monté comme ça.
 *
 * Sur une borne, on ne lit pas un catalogue : on **regarde une pochette**, on
 * en fait défiler d'autres du doigt, et le morceau choisi occupe l'écran pendant
 * qu'on décide. La différence n'est pas décorative. Une liste demande de lire
 * douze titres pour choisir ; un rayon de pochettes se parcourt d'un coup d'œil,
 * et l'on retrouve la troisième en partant de la gauche sans savoir son nom.
 *
 * ─── LE NIVEAU EST LA PREMIÈRE CHOSE QU'ON REGARDE ──────────────────────────
 *
 * « facile / normal / difficile » ne dit rien du morceau : *Zen Devils* en
 * facile est plus dur que *Blippy Trance* en normal, et le menu affichait le
 * même mot pour les deux. Les trois difficultés sont donc devenues trois
 * **pastilles chiffrées**, comme partout dans le genre — vert, ambre, magenta —
 * et le chiffre change avec le morceau. C'est la seule information qui permette
 * de choisir sans avoir déjà joué.
 *
 * ─── LES DEUX RÉPERTOIRES RESTENT SÉPARÉS ───────────────────────────────────
 *
 * La synthèse et les enregistrements ne se jouent pas pareil, et le menu ne les
 * mélange pas. **内蔵音源** : les morceaux dont le joueur tient la mélodie, où
 * une note ratée ne sonne pas. **録音** : les bandes, où rater assourdit la
 * musique. La règle du jeu change avec le support ; il faut le savoir avant.
 */

import {
  DIFFICULTE, DIFFICULTES, REPERTOIRE, TIMBRE, dureeDe as dureeMorceau, repartir,
  type Difficulte,
} from '@rythmotom/engine';

import { Jaquette } from '../composants/Jaquette.js';
import { ENREGISTREMENTS, LICENCES } from '../pistes/index.js';
import {
  couleurDe, dureeDe, epreuveEnregistree, epreuveSynthese, idDe, niveauDeLEpreuve,
  sousTitreDe, tempoDe, titreDe, type Epreuve,
} from '../lib/epreuve.js';
import { cleRecord, type Reglages } from '../lib/reglages.js';

/** Le nom court de chaque difficulté, en trois lettres façon borne. */
const SIGLE: Readonly<Record<Difficulte, string>> = {
  [DIFFICULTE.FACILE]: 'BASIC',
  [DIFFICULTE.NORMAL]: 'ADV',
  [DIFFICULTE.DIFFICILE]: 'EXP',
};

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

/** La sorte d'un morceau, telle que la pochette et le rayon l'affichent. */
type Sorte = 'synthese' | 'voix' | 'bande';

export function Accueil({
  reglages, epreuve, difficulte, onEpreuve, onDifficulte, onJouer, onCalibrer, onReglage,
}: Props) {
  const record = reglages.records[cleRecord(idDe(epreuve), difficulte)];
  const combien = epreuve.sorte === 'synthese'
    ? repartir(epreuve.morceau, difficulte).aJouer.length
    : null;
  const cale = reglages.calibration.retenues > 0;
  const teinte = couleurDe(epreuve);
  const sorteDe = (e: Epreuve): Sorte => {
    if (e.sorte === 'enregistrement') return 'bande';
    return e.morceau.melodie.timbre === TIMBRE.VOIX ? 'voix' : 'synthese';
  };

  /** Une pochette du rayon. */
  const vignette = (e: Epreuve) => {
    const choisie = idDe(e) === idDe(epreuve);
    return (
      <li key={idDe(e)}>
        <button
          type="button"
          className={`vignette ${choisie ? 'vignette--choisie' : ''}`}
          style={{ ['--teinte' as string]: couleurDe(e) }}
          onClick={() => onEpreuve(e)}
          aria-pressed={choisie}
        >
          <Jaquette id={idDe(e)} titre={titreDe(e)} couleur={couleurDe(e)} sorte={sorteDe(e)} />
          <span className="vignette__titre">{titreDe(e)}</span>
        </button>
      </li>
    );
  };

  return (
    <section className="ecran menu" style={{ ['--teinte' as string]: teinte }}>
      {/* ── L'enseigne, réduite à une plaque ────────────────────────────── */}
      <header className="marque">
        <p className="marque__kana" lang="ja">リズモトム</p>
        <h1 className="marque__nom">Rythmo<span>tom</span></h1>
        <span className="marque__etat">
          <span className={`del ${cale ? 'del--verte' : 'del--ambre'}`} aria-hidden="true" />
          <span className="mono">{cale ? 'calé' : 'à caler'}</span>
        </span>
      </header>

      {/*
        ── La scène ────────────────────────────────────────────────────────
        Le morceau choisi, en grand, avec ce qu'on veut savoir avant d'appuyer :
        son tempo, sa durée, et ce qu'il coûte à chaque difficulté.
      */}
      <div className="scene">
        <div className="scene__pochette">
          <Jaquette
            id={idDe(epreuve)} titre={titreDe(epreuve)}
            couleur={teinte} sorte={sorteDe(epreuve)}
          />
        </div>

        <div className="scene__texte">
          <h2 className="scene__titre">{titreDe(epreuve)}</h2>
          <p className="scene__sous">{sousTitreDe(epreuve)}</p>
          <p className="scene__mesures mono">
            <span className="scene__bpm">{Math.round(tempoDe(epreuve))}</span>
            <span className="scene__unite">BPM</span>
            <span className="scene__duree">{minutes(dureeDe(epreuve))}</span>
          </p>
        </div>

        {/*
          Les trois difficultés, chiffrées.

          Ce sont les seuls boutons de l'écran qui changent de valeur selon le
          morceau, et c'est tout leur intérêt : le même mot ne recouvre pas le
          même effort d'une bande à l'autre.
        */}
        <div className="paliers" role="group" aria-label="Difficulté">
          {DIFFICULTES.map((d) => {
            const niveau = niveauDeLEpreuve(epreuve, d);
            return (
              <button
                key={d}
                type="button"
                className={`palier palier--${d} ${d === difficulte ? 'palier--actif' : ''}`}
                onClick={() => onDifficulte(d)}
                aria-pressed={d === difficulte}
                aria-label={`${d}, niveau ${niveau ?? 'inconnu'}`}
              >
                <span className="palier__sigle">{SIGLE[d]}</span>
                <span className="palier__niveau">{niveau ?? '—'}</span>
              </button>
            );
          })}
        </div>

        <p className="scene__lecture mono">
          {combien !== null
            ? `${combien} notes · ${difficulte === DIFFICULTE.DIFFICILE
              ? 'la machine se tait' : 'la machine joue le reste'}`
            : `densité ${PART[difficulte]} · la bande ne change pas`}
          {record !== undefined && (
            <span className="scene__record"> · record {record.rang} {record.points.toLocaleString('fr-FR')}</span>
          )}
        </p>
      </div>

      <button type="button" className="depart" onClick={onJouer}>
        <span className="depart__kana" lang="ja" aria-hidden="true">開始</span>
        <span className="depart__mot">Lancer</span>
      </button>

      {/* ── Les deux rayons ─────────────────────────────────────────────── */}
      <section className="rayon">
        <h2 className="rayon__titre">
          <span className="rayon__kana" lang="ja">内蔵音源</span>
          Générateur interne
          <span className="rayon__compte mono">{REPERTOIRE.length}</span>
          <span className="rayon__note">une note ratée ne sonne pas</span>
        </h2>
        <ul className="rayon__liste">
          {REPERTOIRE.map((m) => vignette(epreuveSynthese(m)))}
        </ul>
      </section>

      <section className="rayon">
        <h2 className="rayon__titre">
          <span className="rayon__kana" lang="ja">録音</span>
          Bandes
          <span className="rayon__compte mono">{ENREGISTREMENTS.length}</span>
          <span className="rayon__note">rater assourdit la musique</span>
        </h2>
        <ul className="rayon__liste">
          {ENREGISTREMENTS.map((p) => vignette(epreuveEnregistree(p)))}
        </ul>
      </section>

      {/* ── Le tiroir : ce qu'on règle une fois, puis plus jamais ───────── */}
      <details className="tiroir">
        <summary className="tiroir__titre">
          Réglages
          {!cale && <span className="tiroir__alerte">latence à mesurer</span>}
        </summary>

        <div className="reglages">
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
        </div>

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
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="credit__lien">
                {l.nom}
              </a>
            </li>
          ))}
        </ul>
      </details>

      <p className="notice">
        <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd> ou les flèches.
        Au doigt, toute la colonne répond. Les notes longues se <strong>tiennent</strong>,
        les notes reliées se frappent <strong>à deux doigts</strong>.
      </p>
    </section>
  );
}

/** Réexporté pour que `App` n'ait pas à connaître le moteur. */
export const dureeParDefaut = dureeMorceau;
