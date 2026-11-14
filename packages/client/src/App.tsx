/**
 * L'enchaînement des écrans.
 *
 * Quatre états et rien de plus : accueil, calibration, jeu, résultat. La
 * calibration est une fenêtre posée sur l'accueil ; le jeu et le résultat
 * gardent le même clocher, les cloches au même endroit. Il n'y a
 * ni salon, ni table, ni serveur — c'est le seul jeu du rack dans ce cas, et
 * c'est ce qui lui permet de tenir tout entier dans un onglet sans réseau.
 */

import { Suspense, lazy, useCallback, useEffect, useState } from 'react';

import { DIFFICULTE, REPERTOIRE, type Calibration, type Difficulte, type Morceau } from '@rythmotom/engine';
import { LienArcade, useVolume } from '@tombp/arcade';

import { misSousTension, prechargerSon } from './audio/bruitages.js';
import { Signature } from './composants/Signature.js';
import { ToMaiMai } from './composants/ToMaiMai.js';
import { Accueil } from './ecrans/Accueil.js';
import type { Resultat as ResultatJeu } from './ecrans/Jeu.js';
import { epreuveEnregistree, epreuveSynthese, idDe, type Epreuve } from './lib/epreuve.js';
import { lister, retirer } from './lib/bibliotheque.js';
import { chargerLocales } from './lib/locales.js';
import type { Etiquette } from './pistes/index.js';
import { reprendre, type Importe } from './lib/import.js';
import { ecrireReglages, garderRecord, lireReglages, type Reglages } from './lib/reglages.js';

type Ecran = 'accueil' | 'calibration' | 'jeu' | 'resultat' | 'editeur';

/*
 * L'éditeur n'arrive qu'à la demande.
 *
 * Il pèse une trentaine de kilo-octets — grille, transport, export — pour une
 * fonction que la plupart des visites n'ouvriront jamais. La faire payer à
 * l'ouverture de la page reviendrait à ralentir tout le monde pour quelques-uns,
 * et le budget du premier écran est tenu de près.
 */
/*
 * La piste arrive à part, elle aussi : demandée dès que l'accueil est posé et
 * que le navigateur souffle, puis au clic sur « Sonner » au plus tard — la
 * transition de l'accueil lui laisse le temps d'arriver.
 *
 * Le résultat (et sa volée) et la mise à l'heure de l'horloge ne servent
 * jamais au premier écran : ils arrivent à part. Le résultat est demandé dès
 * qu'une partie commence, pour être là au dernier coup.
 */
const chargerJeu = () => import('./ecrans/Jeu.js').then((m) => ({ default: m.Jeu }));
const Jeu = lazy(chargerJeu);
const chargerResultat = () => import('./ecrans/Resultat.js').then((m) => ({ default: m.Resultat }));
const Resultat = lazy(chargerResultat);
const EcranCalibration = lazy(() => import('./ecrans/Calibration.js').then((m) => ({ default: m.Calibration })));

const Editeur = lazy(() => import('./ecrans/Editeur.js').then((m) => ({ default: m.Editeur })));

const PREMIER = epreuveSynthese(REPERTOIRE[0] as Morceau);

/**
 * La durée du coulissement, en millisecondes.
 *
 * La même valeur ici et dans `@keyframes coulisse-menu` : plus courte, le
 * menu serait coupé en plein mouvement ; plus longue, on attendrait un écran
 * vide avant que la piste arrive.
 */
const DUREE_TRANSITION = 260;

export function App() {
  const [ecran, setEcran] = useState<Ecran>('accueil');
  /*
   * Le son vient du cadre commun, pas des réglages du jeu.
   *
   * Une seule clé (`tombp.volume`) pour les onze jeux et le hub : le bouton de
   * son du bandeau et le potard du tiroir règlent la même chose, et le réglage
   * suit le joueur d'une cartouche à l'autre.
   */
  const { volume, regler: reglerVolume } = useVolume();
  /*
   * Le passage du meuble à l'écran.
   *
   * Le menu coulisse vers le haut pendant que le tube se met sous tension.
   * C'est une transition **interne** au jeu : elle n'a rien à voir avec le
   * rideau du cadre commun, qui encadre l'entrée et la sortie du hub, et les
   * deux ne se croisent jamais — celle-ci ne joue qu'entre deux écrans d'une
   * `<App>` déjà montée.
   */
  const [transition, setTransition] = useState(false);
  const [reglages, setReglages] = useState<Reglages>(lireReglages);
  const [epreuve, setEpreuve] = useState<Epreuve>(PREMIER);
  const [difficulte, setDifficulte] = useState<Difficulte>(DIFFICULTE.FACILE);
  const [resultat, setResultat] = useState<ResultatJeu | null>(null);
  const [record, setRecord] = useState(false);
  /*
   * Les morceaux apportés par le joueur.
   *
   * Ils sont rangés sur sa machine — fichier et carte — et relus à l'ouverture :
   * on ne redépose rien, et l'analyse ne se refait pas. Un morceau qu'on vient
   * d'apporter devient l'épreuve courante tout de suite, ce qui est ce qu'on
   * veut après avoir attendu son analyse.
   */
  const [importes, setImportes] = useState<readonly Importe[]>([]);

  useEffect(() => {
    let vivant = true;
    void lister().then((ranges) => {
      if (vivant) setImportes(ranges.map(reprendre));
    });
    return () => { vivant = false; };
  }, []);

  /*
   * Le répertoire personnel, s'il existe.
   *
   * Fabriqué par `scripts/cartes-locales.mjs` dans un dossier ignoré par git :
   * un dépôt cloné n'en a pas, la requête rend 404, et le rayon reste vide sans
   * qu'aucune erreur ne s'affiche. Il n'y a rien à montrer, c'est tout.
   */
  const [locales, setLocales] = useState<readonly Etiquette[]>([]);

  useEffect(() => {
    let vivant = true;
    void chargerLocales().then((l) => { if (vivant) setLocales(l); });
    return () => { vivant = false; };
  }, []);

  // L'accueil posé, la piste se charge en silence.
  useEffect(() => {
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const plusTard = () => { void chargerJeu(); void prechargerSon('corde'); };
    if (ric) ric(plusTard, { timeout: 2500 });
    else window.setTimeout(plusTard, 1200);
  }, []);

  // Une partie commence : le résultat se charge pendant qu'on joue.
  useEffect(() => {
    if (ecran === 'jeu') {
      void chargerResultat();
      void prechargerSon('volee');
    }
  }, [ecran]);

  const accueillir = useCallback((i: Importe) => {
    // Le même fichier redéposé porte le même identifiant : on remplace au lieu
    // d'empiler deux fois la même chose.
    setImportes((liste) => [...liste.filter((x) => x.id !== i.id), i]);
    setEpreuve(epreuveEnregistree(i.etiquette));
  }, []);

  const ecarter = useCallback((id: string) => {
    setImportes((liste) => {
      const parti = liste.find((x) => x.id === id);
      // L'URL d'objet retient le fichier en mémoire tant qu'on ne la révoque
      // pas : la relâcher ici évite de garder des dizaines de méga-octets pour
      // un morceau qu'on vient de jeter.
      if (parti !== undefined) URL.revokeObjectURL(parti.url);
      return liste.filter((x) => x.id !== id);
    });
    void retirer(id);
    setEpreuve((e) => (idDe(e) === id ? PREMIER : e));
  }, []);

  const enregistrer = useCallback((suite: Reglages) => {
    setReglages(suite);
    ecrireReglages(suite);
  }, []);

  /** Laisse le menu coulisser avant de céder la place à la piste. */
  const lancer = useCallback(() => {
    // Le son d'abord, et sans rien d'asynchrone avant : c'est ce clic qui
    // débloque le contexte audio pour le reste de la partie.
    misSousTension();
    void chargerJeu();
    setTransition(true);
    window.setTimeout(() => {
      setEcran('jeu');
      setTransition(false);
    }, DUREE_TRANSITION);
  }, []);

  const retourAccueil = useCallback(() => setEcran('accueil'), []);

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
        <Suspense fallback={<div className="scene" aria-busy="true" />}>
        <Jeu
          epreuve={epreuve}
          difficulte={difficulte}
          calibration={reglages.calibration}
          anticipation={reglages.anticipation}
          image={reglages.image}
          volume={volume}
          onFini={finDeJeu}
          onQuitter={() => setEcran('accueil')}
          onAnticipation={(a) => enregistrer({ ...reglages, anticipation: a })}
          onCalibration={(c) => enregistrer({ ...reglages, calibration: c })}
        />
        </Suspense>
      </main>
    );
  }

  if (ecran === 'editeur' && epreuve.sorte === 'enregistrement') {
    return (
      <main className="app">
        <Suspense
          fallback={<p className="editeur__attente mono">ouverture de l’éditeur…</p>}
        >
          <Editeur
            piste={epreuve.piste}
            difficulte={difficulte}
            volume={volume}
            onQuitter={() => setEcran('accueil')}
          />
        </Suspense>
      </main>
    );
  }

  if (ecran === 'resultat' && resultat !== null) {
    return (
      <main className="app">
        <Suspense fallback={null}>
        <Resultat
          epreuve={epreuve}
          difficulte={difficulte}
          compte={resultat.compte}
          precision={resultat.precision}
          rang={resultat.rang}
          record={record}
          ratees={resultat.ratees}
          duree={resultat.duree}
          onRejouer={() => setEcran('jeu')}
          onAccueil={() => setEcran('accueil')}
        />
        </Suspense>
      </main>
    );
  }

  return (
    <main className={`app ${transition ? 'app--transition' : ''}`.trim()}>
      <Accueil
        reglages={reglages}
        epreuve={epreuve}
        difficulte={difficulte}
        onEpreuve={setEpreuve}
        onEditer={epreuve.sorte === 'enregistrement' ? () => setEcran('editeur') : null}
        locales={locales}
        importes={importes}
        onImporte={accueillir}
        onRetire={ecarter}
        volume={volume}
        onVolume={reglerVolume}
        onDifficulte={setDifficulte}
        onJouer={lancer}
        onCalibrer={() => setEcran('calibration')}
        onReglage={(partiel) => enregistrer({ ...reglages, ...partiel })}
        inerte={ecran === 'calibration'}
      />
      {/*
        La mise à l'heure de l'horloge s'ouvre par-dessus l'accueil, comme une
        fenêtre de la cabine : on ne quitte pas le clocher pour la régler.
      */}
      {ecran === 'calibration' && (
        <Suspense fallback={null}>
          <EcranCalibration
            volume={volume}
            onFini={finDeCalibration}
            onQuitter={retourAccueil}
          />
        </Suspense>
      )}
      <footer className="pied">
        <div className="pied__liens">
          <LienArcade id="TBP-010" />
          <ToMaiMai />
        </div>
        <Signature />
      </footer>
    </main>
  );
}
