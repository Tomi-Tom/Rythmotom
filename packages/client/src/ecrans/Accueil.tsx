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
  DIFFICULTE, DIFFICULTES, REPERTOIRE, TIMBRE, VITESSES, anticipationDe,
  dureeDe as dureeMorceau, repartir, vitesseDe,
  type Difficulte,
} from '@rythmotom/engine';

import { useState } from 'react';

import { clicMenu } from '../audio/bruitages.js';
import { Apport } from '../composants/Apport.js';
import { Preecoute } from '../composants/Preecoute.js';
import { Jaquette } from '../composants/Jaquette.js';
import { ENREGISTREMENTS, LICENCES } from '../pistes/index.js';
import {
  couleurDe, dureeDe, epreuveEnregistree, epreuveSynthese, idDe, niveauDeLEpreuve,
  sousTitreDe, tempoDe, titreDe, type Epreuve,
} from '../lib/epreuve.js';
import type { Importe } from '../lib/import.js';
import { filtrer } from '../lib/locales.js';
import type { Etiquette } from '../pistes/index.js';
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
  /** Le volume partagé de la collection, rendu par `useVolume()`. */
  readonly volume: number;
  readonly onVolume: (v: number) => void;
  /** Les morceaux que le joueur a apportés, gardés d'une visite à l'autre. */
  readonly importes: readonly Importe[];
  readonly onImporte: (i: Importe) => void;
  readonly onRetire: (id: string) => void;
  /**
   * Ouvre l'éditeur de carte, ou `null` quand il n'a rien à éditer.
   *
   * Les morceaux du générateur interne sont écrits en notation textuelle dans
   * le dépôt : leur « carte » est la partition elle-même, et la modifier depuis
   * un écran de jeu n'aurait pas de sens. Les bandes, elles, ont une carte de
   * notes — analysée ou écrite — et c'est celle-là qu'on ouvre.
   */
  readonly onEditer: (() => void) | null;
  /**
   * Le répertoire personnel, s'il y en a un.
   *
   * Il vit hors du dépôt, peut compter quatre cents morceaux, et n'existe que
   * sur la machine qui l'a fabriqué.
   */
  readonly locales: readonly Etiquette[];
}

/**
 * Combien de pochettes on montre avant d'attendre une recherche.
 *
 * À quatre cents morceaux, tout afficher fait une page de dix mille pixels dans
 * laquelle on ne retrouve rien. On en montre assez pour parcourir, et le champ
 * de recherche fait le reste — c'est ainsi qu'on cherche dans une
 * discothèque, pas en faisant défiler.
 */
const LOCALES_MONTREES = 48;

/** La sorte d'un morceau, telle que la pochette et le rayon l'affichent. */
type Sorte = 'synthese' | 'voix' | 'bande';

export function Accueil({
  reglages, epreuve, difficulte, onEpreuve, onDifficulte, onJouer, onCalibrer, onReglage,
  volume, onVolume, importes, onImporte, onRetire, onEditer, locales,
}: Props) {
  const [recherche, setRecherche] = useState('');
  const trouvees = filtrer(locales, recherche);
  const record = reglages.records[cleRecord(idDe(epreuve), difficulte)];
  const combien = epreuve.sorte === 'synthese'
    ? repartir(epreuve.morceau, difficulte).aJouer.length
    : null;
  const cale = reglages.calibration.retenues > 0;

  /**
   * NORMAL et DIFFICILE donnent-elles exactement la même carte ?
   *
   * Sur Veilleuse et Poupée de données, `surDemiTemps` capture déjà toute la
   * mélodie : EXP ne rajoute pas une note. Le menu affichait alors deux
   * pastilles au même chiffre sans le dire, et la promesse « en difficile, la
   * machine se tait » était déjà tenue en normal. On le dit maintenant.
   */
  const memeQueNormal = (d: Difficulte): boolean => {
    if (epreuve.sorte !== 'synthese' || d !== DIFFICULTE.DIFFICILE) return false;
    const normal = repartir(epreuve.morceau, DIFFICULTE.NORMAL).aJouer.length;
    const difficile = repartir(epreuve.morceau, DIFFICULTE.DIFFICILE).aJouer.length;
    return normal === difficile;
  };
  const teinte = couleurDe(epreuve);

  // Le cran le plus proche de la valeur enregistrée : elle peut venir d'une
  // version antérieure, où le réglage était continu.
  const vitesse = vitesseDe(reglages.anticipation);
  const rangVitesse = VITESSES.reduce(
    (meilleur, v, i) => (Math.abs(v - vitesse) < Math.abs((VITESSES[meilleur] as number) - vitesse)
      ? i : meilleur),
    0,
  );
  const vitesseVoisine = (pas: number): number => {
    const i = Math.min(VITESSES.length - 1, Math.max(0, rangVitesse + pas));
    return VITESSES[i] as number;
  };
  const sorteDe = (e: Epreuve): Sorte => {
    if (e.sorte === 'enregistrement') return 'bande';
    return e.morceau.melodie.timbre === TIMBRE.VOIX ? 'voix' : 'synthese';
  };

  /** Une pochette du rayon. `retirer` n'est donné qu'aux morceaux apportés. */
  const vignette = (e: Epreuve, retirer?: () => void) => {
    const choisie = idDe(e) === idDe(epreuve);
    return (
      <li key={idDe(e)}>
        <button
          type="button"
          className={`vignette ${choisie ? 'vignette--choisie' : ''}`}
          style={{ ['--teinte' as string]: couleurDe(e) }}
          onClick={() => { clicMenu(); onEpreuve(e); }}
          aria-pressed={choisie}
        >
          <Jaquette id={idDe(e)} titre={titreDe(e)} couleur={couleurDe(e)} sorte={sorteDe(e)} />
          <span className="vignette__titre">{titreDe(e)}</span>
        </button>
        {retirer !== undefined && (
          <button
            type="button"
            className="vignette__retirer"
            onClick={retirer}
            aria-label={`Retirer ${titreDe(e)} de vos morceaux`}
          >
            retirer
          </button>
        )}
      </li>
    );
  };

  return (
    <section className="ecran menu" style={{ ['--teinte' as string]: teinte }}>
      {/*
        ── La colonne de gauche : ce qu’on choisit ─────────────────────
        Sur mobile elle n’est qu’un `div` sans style, et le flux reste
        celui d’avant. À 820 px, elle devient la moitié gauche, collante,
        pendant que les rayons défilent à droite.
      */}
      <div className="menu__gauche">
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
          ── L'état du calage, hors du tiroir ─────────────────────────────────
          Une DEL de dix pixels au coin de l'enseigne et une mention au fond
          d'un `<details>` replié : c'était dire la chose sans la montrer. Non
          calé, le jeu est faux d'un bout à l'autre, et l'on croit que c'est
          soi — cela mérite une ligne qu'on ne peut pas ne pas voir, avec le
          geste qui la fait disparaître à portée du pouce.
        */}
        {!cale && (
          <p className="alerte-calage">
            <span className="del del--ambre" aria-hidden="true" />
            Latence non réglée — le jugement sera faux.
            <button type="button" className="alerte-calage__lien" onClick={onCalibrer}>
              régler maintenant
            </button>
          </p>
        )}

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

            {/*
              L'écoute n'a de sens que pour une bande : un morceau du générateur
              interne n'existe pas en fichier — il est joué par le synthétiseur au
              moment où on le lance, et il n'y a rien à pré-écouter.
            */}
            {epreuve.sorte === 'enregistrement' && (
              <Preecoute
                fichier={epreuve.piste.fichier}
                duree={dureeDe(epreuve)}
                volume={volume}
              />
            )}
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
              const identique = memeQueNormal(d);
              return (
                <button
                  key={d}
                  type="button"
                  className={`palier palier--${d} ${d === difficulte ? 'palier--actif' : ''}`}
                  onClick={() => { clicMenu(); onDifficulte(d); }}
                  aria-pressed={d === difficulte}
                  aria-label={`${d}, niveau ${niveau ?? 'inconnu'}${identique ? ', identique à normal' : ''}`}
                >
                  <span className="palier__sigle">{SIGLE[d]}</span>
                  <span className="palier__niveau">{niveau ?? '—'}</span>
                  {identique && <span className="palier__meme">= ADV</span>}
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

        {/*
          ── La vitesse de défilement ────────────────────────────────────────
          Elle était rangée dans le tiroir, sous le nom « Défilement », et se
          réglait en secondes d'anticipation. Personne ne raisonne comme ça :
          on pense « c'est trop lent, monte d'un cran ». Sur une carte à neuf
          notes par seconde, c'est aussi le seul réglage qui aère la lecture —
          il écarte les notes sans en retirer une seule — donc il n'avait rien
          à faire derrière un repli.
        */}
        <div className="vitesse">
          <span className="vitesse__nom">
            <span lang="ja">速度</span> Vitesse
          </span>
          <button
            type="button"
            className="vitesse__cran"
            onClick={() => onReglage({ anticipation: anticipationDe(vitesseVoisine(-1)) })}
            disabled={rangVitesse === 0}
            aria-label="Ralentir"
          >
            −
          </button>
          <output className="vitesse__valeur mono">
            ×{vitesse.toFixed(2).replace(/0$/, '')}
          </output>
          <button
            type="button"
            className="vitesse__cran"
            onClick={() => onReglage({ anticipation: anticipationDe(vitesseVoisine(1)) })}
            disabled={rangVitesse === VITESSES.length - 1}
            aria-label="Accélérer"
          >
            +
          </button>
        </div>

        <button type="button" className="depart" onClick={onJouer}>
          <span className="depart__kana" lang="ja" aria-hidden="true">開始</span>
          <span className="depart__mot">Lancer</span>
        </button>

        {onEditer !== null && (
          <button type="button" className="editer" onClick={onEditer}>
            <span className="editer__kana" lang="ja" aria-hidden="true">譜面</span>
            Écrire la carte
          </button>
        )}
      </div>

      {/* ── La colonne de droite : ce qu’on parcourt ──────────────────── */}
      <div className="menu__droite">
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

        {/*
          ── Le répertoire personnel ──────────────────────────────────────────
          Absent d'un dépôt cloné : il n'apparaît que si quelqu'un a déposé des
          fichiers et lancé `scripts/cartes-locales.mjs`.
        */}
        {locales.length > 0 && (
          <section className="rayon">
            <h2 className="rayon__titre">
              <span className="rayon__kana" lang="ja">個人</span>
              Votre répertoire
              <span className="rayon__compte mono">{locales.length}</span>
              <span className="rayon__note">hors catalogue</span>
            </h2>

            <input
              type="search"
              className="rayon__recherche"
              placeholder="Chercher un titre ou un recueil…"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              aria-label="Chercher dans votre répertoire"
            />

            {trouvees.length === 0 ? (
              <p className="rayon__vide mono">rien ne correspond</p>
            ) : (
              <>
                <ul className="rayon__liste">
                  {trouvees.slice(0, LOCALES_MONTREES)
                    .map((l) => vignette(epreuveEnregistree(l)))}
                </ul>
                {trouvees.length > LOCALES_MONTREES && (
                  <p className="rayon__reste mono">
                    {LOCALES_MONTREES} sur {trouvees.length} — précisez la recherche
                  </p>
                )}
              </>
            )}
          </section>
        )}

        {/*
          ── Le rayon suivant : ce que le joueur apporte au navigateur ────────
          Il est vide au départ et le reste pour la plupart des visites. Il n'est
          pas caché pour autant : c'est la seule façon de jouer un morceau que le
          catalogue n'a pas le droit d'héberger, et personne ne cherche une
          fonction dont il ignore l'existence.
        */}
        <section className="rayon">
          <h2 className="rayon__titre">
            <span className="rayon__kana" lang="ja">持ち込み</span>
            Vos morceaux
            {importes.length > 0 && <span className="rayon__compte mono">{importes.length}</span>}
            <span className="rayon__note">analysé sur l’appareil</span>
          </h2>
          {importes.length > 0 && (
            <ul className="rayon__liste">
              {importes.map((i) => vignette(
                epreuveEnregistree(i.etiquette), () => onRetire(i.id),
              ))}
            </ul>
          )}
          <Apport onImporte={onImporte} />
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
              <span className="potard__nom">Niveau</span>
              <input
                type="range" min={0} max={1} step={0.05}
                value={volume}
                onChange={(e) => onVolume(Number(e.target.value))}
              />
              <output className="mono">{Math.round(volume * 100)}</output>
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
      </div>
    </section>
  );
}

/** Réexporté pour que `App` n'ait pas à connaître le moteur. */
export const dureeParDefaut = dureeMorceau;
