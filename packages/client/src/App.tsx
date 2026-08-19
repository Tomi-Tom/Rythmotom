/**
 * L'enchaînement des écrans.
 *
 * Quatre états et rien de plus : accueil, calibration, jeu, résultat. Il n'y a
 * ni salon, ni table, ni serveur — c'est le seul jeu du rack dans ce cas, et
 * c'est ce qui lui permet de tenir tout entier dans un onglet sans réseau.
 */

import { useCallback, useState } from 'react';

import { DIFFICULTE, REPERTOIRE, type Calibration, type Difficulte, type Morceau } from '@rythmotom/engine';

import { BackToHub } from './composants/BackToHub.js';
import { Signature } from './composants/Signature.js';
import { Accueil } from './ecrans/Accueil.js';
import { Calibration as EcranCalibration } from './ecrans/Calibration.js';
import { Jeu, type Resultat as ResultatJeu } from './ecrans/Jeu.js';
import { Resultat } from './ecrans/Resultat.js';
import { epreuveEnregistree, epreuveSynthese, idDe, type Epreuve } from './lib/epreuve.js';
import type { Importe } from './lib/import.js';
import { ecrireReglages, garderRecord, lireReglages, type Reglages } from './lib/reglages.js';

type Ecran = 'accueil' | 'calibration' | 'jeu' | 'resultat';

const PREMIER = epreuveSynthese(REPERTOIRE[0] as Morceau);

export function App() {
  const [ecran, setEcran] = useState<Ecran>('accueil');
  const [reglages, setReglages] = useState<Reglages>(lireReglages);
  const [epreuve, setEpreuve] = useState<Epreuve>(PREMIER);
  const [difficulte, setDifficulte] = useState<Difficulte>(DIFFICULTE.FACILE);
  const [resultat, setResultat] = useState<ResultatJeu | null>(null);
  const [record, setRecord] = useState(false);
  /*
   * Les morceaux apportés par le joueur, pour la durée de la session.
   *
   * On ne les range pas : garder une copie des fichiers dans le navigateur
   * ferait de ce jeu une bibliothèque musicale, avec les questions que cela
   * pose, pour épargner un glisser-déposer. Le morceau choisi devient l'épreuve
   * courante tout de suite — c'est ce qu'on veut après avoir attendu l'analyse.
   */
  const [importes, setImportes] = useState<readonly Importe[]>([]);

  const accueillir = useCallback((i: Importe) => {
    setImportes((liste) => [...liste, i]);
    setEpreuve(epreuveEnregistree(i.etiquette));
  }, []);

  const enregistrer = useCallback((suite: Reglages) => {
    setReglages(suite);
    ecrireReglages(suite);
  }, []);

  const finDeCalibration = useCallback((calibration: Calibration) => {
    setReglages((r) => {
      const suite = { ...r, calibration };
      ecrireReglages(suite);
      return suite;
    });
    setEcran('accueil');
  }, []);

  const finDeJeu = useCallback((r: ResultatJeu) => {
    setResultat(r);
    setReglages((precedents) => {
      const trace = { points: r.compte.points, precision: r.precision, rang: r.rang };
      const suite = garderRecord(precedents, idDe(epreuve), difficulte, trace);
      setRecord(suite !== precedents);
      ecrireReglages(suite);
      return suite;
    });
    setEcran('resultat');
  }, [epreuve, difficulte]);

  if (ecran === 'jeu') {
    return (
      <main className="app app--jeu">
        <Jeu
          epreuve={epreuve}
          difficulte={difficulte}
          calibration={reglages.calibration}
          anticipation={reglages.anticipation}
          volume={reglages.volume}
          onFini={finDeJeu}
          onQuitter={() => setEcran('accueil')}
        />
      </main>
    );
  }

  if (ecran === 'calibration') {
    return (
      <main className="app">
        <EcranCalibration
          volume={reglages.volume}
          onFini={finDeCalibration}
          onQuitter={() => setEcran('accueil')}
        />
      </main>
    );
  }

  if (ecran === 'resultat' && resultat !== null) {
    return (
      <main className="app">
        <Resultat
          epreuve={epreuve}
          difficulte={difficulte}
          compte={resultat.compte}
          precision={resultat.precision}
          rang={resultat.rang}
          record={record}
          onRejouer={() => setEcran('jeu')}
          onAccueil={() => setEcran('accueil')}
        />
        <footer className="pied">
          <BackToHub />
          <Signature />
        </footer>
      </main>
    );
  }

  return (
    <main className="app">
      <Accueil
        reglages={reglages}
        epreuve={epreuve}
        difficulte={difficulte}
        onEpreuve={setEpreuve}
        importes={importes}
        onImporte={accueillir}
        onDifficulte={setDifficulte}
        onJouer={() => setEcran('jeu')}
        onCalibrer={() => setEcran('calibration')}
        onReglage={(partiel) => enregistrer({ ...reglages, ...partiel })}
      />
      <footer className="pied">
        <BackToHub />
        <Signature />
      </footer>
    </main>
  );
}
