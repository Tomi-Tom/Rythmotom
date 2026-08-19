/**
 * L'accueil : choisir un morceau, une part de mélodie, et partir.
 *
 * La difficulté n'est pas présentée comme une difficulté mais comme un
 * **partage**, parce que c'est ce qu'elle est : « la machine joue le reste ».
 * Un joueur qui choisit « facile » dans un jeu de rythme s'attend à entendre
 * une version appauvrie du morceau et hésite ; il faut lui dire tout de suite
 * que la musique sera la même, et que seule sa part change.
 */

import {
  DIFFICULTE, DIFFICULTES, REPERTOIRE, dureeDe, repartir,
  type Difficulte, type Morceau,
} from '@rythmotom/engine';

import { cleRecord, type Reglages } from '../lib/reglages.js';

const PART: Readonly<Record<Difficulte, string>> = {
  [DIFFICULTE.FACILE]: 'les temps',
  [DIFFICULTE.NORMAL]: 'les temps et les demi-temps',
  [DIFFICULTE.DIFFICILE]: 'toute la mélodie',
};

const minutes = (s: number): string =>
  `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

interface Props {
  readonly reglages: Reglages;
  readonly morceau: Morceau;
  readonly difficulte: Difficulte;
  readonly onMorceau: (m: Morceau) => void;
  readonly onDifficulte: (d: Difficulte) => void;
  readonly onJouer: () => void;
  readonly onCalibrer: () => void;
  readonly onReglage: (r: Partial<Reglages>) => void;
}

export function Accueil({
  reglages, morceau, difficulte, onMorceau, onDifficulte, onJouer, onCalibrer, onReglage,
}: Props) {
  const record = reglages.records[cleRecord(morceau.id, difficulte)];
  const combien = repartir(morceau, difficulte).aJouer.length;
  const cale = reglages.calibration.retenues > 0;

  return (
    <section className="ecran accueil">
      <header className="accueil__entete">
        <h1 className="accueil__titre">
          Rythm<span>otom</span>
        </h1>
        <p className="accueil__pitch">
          L’accompagnement tourne tout seul. <strong>La mélodie n’existe que si vous la jouez.</strong>
        </p>
      </header>

      <ul className="disques">
        {REPERTOIRE.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              className={`disque ${m.id === morceau.id ? 'disque--choisi' : ''}`}
              style={{ ['--teinte' as string]: m.couleur }}
              onClick={() => onMorceau(m)}
              aria-pressed={m.id === morceau.id}
            >
              <span className="disque__titre">{m.titre}</span>
              <span className="disque__sous">{m.sousTitre}</span>
              <span className="disque__duree">{minutes(dureeDe(m))}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="parts">
        <p className="parts__intitule">Votre part</p>
        <div className="parts__choix">
          {DIFFICULTES.map((d) => (
            <button
              key={d}
              type="button"
              className={`part ${d === difficulte ? 'part--choisie' : ''}`}
              onClick={() => onDifficulte(d)}
              aria-pressed={d === difficulte}
            >
              <span className="part__nom">{d}</span>
              <span className="part__detail">{PART[d]}</span>
            </button>
          ))}
        </div>
        <p className="parts__reste">
          {combien} notes pour vous
          {difficulte === DIFFICULTE.DIFFICILE
            ? ' — la machine se tait'
            : ' — la machine joue le reste, la mélodie reste entière'}
        </p>
      </div>

      <button type="button" className="jouer" onClick={onJouer}>
        Jouer{record !== undefined && <span className="jouer__record">record {record.rang} · {record.points.toLocaleString('fr-FR')}</span>}
      </button>

      <div className="reglages">
        <button
          type="button"
          className={`reglages__calibrer ${cale ? '' : 'reglages__calibrer--urgent'}`}
          onClick={onCalibrer}
        >
          {cale
            ? `Latence réglée : ${Math.round(reglages.calibration.decalage * 1000)} ms`
            : 'Régler la latence — à faire une fois'}
        </button>

        <label className="reglages__glissiere">
          <span>Vitesse de lecture</span>
          <input
            type="range"
            min={0.7}
            max={3}
            step={0.1}
            value={reglages.anticipation}
            onChange={(e) => onReglage({ anticipation: Number(e.target.value) })}
          />
          <output>{reglages.anticipation.toFixed(1)} s</output>
        </label>

        <label className="reglages__glissiere">
          <span>Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={reglages.volume}
            onChange={(e) => onReglage({ volume: Number(e.target.value) })}
          />
          <output>{Math.round(reglages.volume * 100)}</output>
        </label>
      </div>

      <p className="aide">
        Au clavier : <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd>, ou les flèches.
        Au doigt : toute la colonne répond.
      </p>
    </section>
  );
}
