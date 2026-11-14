/**
 * L'accueil : le haut du clocher, au couchant.
 *
 * ─── CHAQUE MORCEAU EST UNE CLOCHE ──────────────────────────────────────────
 *
 * Les quatre partitions du générateur pendent au beffroi, leur nom coulé dans
 * le bronze, de la plus grosse (Veilleuse) à la plus petite (Orage sec). On en
 * choisit une en la touchant — elle sonne ses premières notes — ou aux
 * flèches. Ce sont **les mêmes cloches, au même endroit** que celles qui
 * pendront au-dessus des quatre couloirs pendant la partie : en lançant, rien
 * ne bouge là-haut, c'est le pupitre qui s'efface pour laisser place aux fils.
 *
 * ─── LE RESTE DE LA CABINE ──────────────────────────────────────────────────
 *
 * - le **pupitre** porte la feuille du morceau choisi : sa portée, son tempo,
 *   et le partage avec la machine — les trois difficultés, chiffrées ;
 * - l'**horloge** est la latence : tant qu'elle n'est pas à l'heure, le
 *   jugement est faux, et elle le dit ;
 * - le **registre** relié de cuir garde les trente-sept bandes et les airs
 *   qu'on apporte ; il s'ouvre par-dessus, comme une fenêtre ;
 * - la **corde**, à droite, sonne le départ.
 *
 * ─── LES DEUX RÉPERTOIRES RESTENT SÉPARÉS ───────────────────────────────────
 *
 * La synthèse (une note ratée ne sonne pas) pend au beffroi ; les bandes
 * (rater assourdit la musique) sont au registre. La règle change avec le
 * support, et la cabine le montre.
 */

import {
  DIFFICULTE, DIFFICULTES, REPERTOIRE, VITESSES, anticipationDe,
  dureeDe as dureeMorceau, repartir, vitesseDe,
  type Difficulte, type Morceau,
} from '@rythmotom/engine';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

import { clicMenu } from '../audio/bruitages.js';
import { Apport } from '../composants/Apport.js';
import { Preecoute } from '../composants/Preecoute.js';
import { Cadran } from '../clocher/Cadran.js';
import { DessinCloche, balancer } from '../clocher/Cloche.js';
import { Fenetre } from '../clocher/Fenetre.js';
import { Centre, Decor, Scene, useGeometrie } from '../clocher/Scene.js';
import { ENREGISTREMENTS, LICENCES } from '../pistes/index.js';
import {
  dureeDe, epreuveEnregistree, epreuveSynthese, idDe, niveauDeLEpreuve,
  sousTitreDe, tempoDe, titreDe, type Epreuve,
} from '../lib/epreuve.js';
import type { Importe } from '../lib/import.js';
import { filtrer } from '../lib/locales.js';
import { NOMS, PALIERS, qualite, useQualite, type Choix } from '../lib/qualite/index.js';
import type { Etiquette } from '../pistes/index.js';
import type { Credit } from '../pistes/credits.js';
import { IMAGE_MAX, IMAGE_MIN, IMAGE_PAS, cleRecord, type Reglages } from '../lib/reglages.js';

/** Le partage avec la machine, en mots de carillonneur. */
const PARTAGE: Readonly<Record<Difficulte, { nom: string; part: string }>> = {
  [DIFFICULTE.FACILE]: { nom: 'Doubler la machine', part: 'les temps' },
  [DIFFICULTE.NORMAL]: { nom: 'Partager', part: 'temps et demi-temps' },
  [DIFFICULTE.DIFFICILE]: { nom: 'Seul au clavier', part: 'tout, elle se tait' },
};

const minutes = (s: number): string =>
  `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')}`;

/** Le nom coulé dans la robe : en capitales, et court. */
const nomCoule = (m: Morceau): string =>
  m.titre.toUpperCase().replace('POUPÉE DE DONNÉES', 'POUPÉE');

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
  /** Ouvre l'éditeur de carte d'une bande, ou `null` quand il n'y a rien à éditer. */
  readonly onEditer: (() => void) | null;
  /** Le répertoire personnel, s'il y en a un (hors dépôt). */
  readonly locales: readonly Etiquette[];
  /** Une fenêtre est posée par-dessus (la mise à l'heure) : l'accueil se tait. */
  readonly inerte?: boolean;
}

/** Combien d'airs du répertoire personnel on montre avant d'attendre une recherche. */
const LOCALES_MONTREES = 48;

type Ouverte = null | 'registre' | 'reglages';

export function Accueil({
  reglages, epreuve, difficulte, onEpreuve, onDifficulte, onJouer, onCalibrer, onReglage,
  volume, onVolume, importes, onImporte, onRetire, onEditer, locales, inerte = false,
}: Props) {
  const g = useGeometrie();
  const [ouverte, setOuverte] = useState<Ouverte>(null);
  const [recherche, setRecherche] = useState('');
  /*
   * Les crédits morceau par morceau n'entrent pas dans le premier écran : ils
   * arrivent quand on ouvre le registre, le seul endroit de l'accueil qui les
   * montre.
   */
  const [credits, setCredits] = useState<Readonly<Record<string, Credit>> | null>(null);
  useEffect(() => {
    if (ouverte !== 'registre' || credits !== null) return undefined;
    let vivant = true;
    void import('../pistes/credits.js').then((m) => { if (vivant) setCredits(m.CREDITS); });
    return () => { vivant = false; };
  }, [ouverte, credits]);
  const clochesRef = useRef<(HTMLButtonElement | null)[]>([]);
  const trouvees = filtrer(locales, recherche);
  const record = reglages.records[cleRecord(idDe(epreuve), difficulte)];
  const cale = reglages.calibration.retenues > 0;
  const choisie = REPERTOIRE.findIndex((m) => epreuve.sorte === 'synthese' && m.id === epreuve.morceau.id);
  const combien = epreuve.sorte === 'synthese'
    ? repartir(epreuve.morceau, difficulte).aJouer.length
    : null;
  const paysage = g.mode === 'paysage';

  /**
   * NORMAL et DIFFICILE donnent-elles exactement la même carte ? Sur
   * Veilleuse et Poupée de données, oui : on le dit au lieu d'afficher deux
   * fois le même chiffre sans explication.
   */
  const memeQueNormal = (d: Difficulte): boolean => {
    if (epreuve.sorte !== 'synthese' || d !== DIFFICULTE.DIFFICILE) return false;
    const normal = repartir(epreuve.morceau, DIFFICULTE.NORMAL).aJouer.length;
    const difficile = repartir(epreuve.morceau, DIFFICULTE.DIFFICILE).aJouer.length;
    return normal === difficile;
  };

  // Le cran le plus proche de la valeur enregistrée.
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

  const choisirCloche = useCallback((i: number, sonner: boolean) => {
    const n = (i + REPERTOIRE.length) % REPERTOIRE.length;
    const m = REPERTOIRE[n];
    if (m === undefined) return;
    onEpreuve(epreuveSynthese(m));
    if (sonner) {
      clicMenu();
      const reduit = document.documentElement.dataset.mouvement === 'reduit';
      balancer(clochesRef.current[n]?.querySelector('.cloche') as HTMLElement | null, 6, 1400, reduit);
    }
  }, [onEpreuve]);

  const fermer = useCallback(() => setOuverte(null), []);

  // ─── Le clavier : ← → une cloche, Entrée sonne, L l'horloge, R le registre ─
  useEffect(() => {
    if (inerte || ouverte !== null) return undefined;
    const touche = (ev: KeyboardEvent) => {
      const cible = ev.target as HTMLElement | null;
      const saisie = cible !== null && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA');
      if (saisie || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        const depart = choisie < 0 ? 0 : choisie + (ev.key === 'ArrowRight' ? 1 : -1);
        choisirCloche(depart, true);
        clochesRef.current[(depart + REPERTOIRE.length) % REPERTOIRE.length]?.focus({ preventScroll: true });
      } else if (ev.key === 'Enter' && !(cible !== null && (cible.tagName === 'BUTTON' || cible.tagName === 'A'))) {
        ev.preventDefault();
        onJouer();
      } else if (ev.key === 'l' || ev.key === 'L') {
        onCalibrer();
      } else if (ev.key === 'r' || ev.key === 'R') {
        setOuverte('registre');
      }
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [inerte, ouverte, choisie, choisirCloche, onJouer, onCalibrer]);

  /** Une entrée du registre : une petite cloche et un titre. */
  const ligne = (e: Epreuve, retirer?: () => void) => {
    const elue = idDe(e) === idDe(epreuve);
    const credit = credits?.[idDe(e)];
    return (
      <li key={idDe(e)} className="registre__ligne">
        <button
          type="button"
          className={`registre__air ${elue ? 'registre__air--elu' : ''}`.trim()}
          onClick={() => { clicMenu(); onEpreuve(e); setOuverte(null); }}
          aria-pressed={elue}
        >
          <span className="registre__clochette" aria-hidden="true" />
          <span className="registre__titre">{titreDe(e)}</span>
          <span className="registre__sous">{sousTitreDe(e)}</span>
        </button>
        {credit !== undefined && (
          <p className="registre__credit">
            <a href={credit.source} target="_blank" rel="noopener noreferrer">{credit.auteur}</a>
            {' · '}
            <a href={credit.licence.url} target="_blank" rel="noopener noreferrer">{credit.licence.nom}</a>
            {` · ${credit.modification.replace(', réencodé', '')}`}
          </p>
        )}
        {retirer !== undefined && (
          <button
            type="button" className="registre__retirer" onClick={retirer}
            aria-label={`Retirer ${titreDe(e)} de vos airs`}
          >
            retirer
          </button>
        )}
      </li>
    );
  };

  const placer = (x: number, y: number, l?: number): CSSProperties | undefined =>
    paysage ? { left: x, top: y, ...(l === undefined ? {} : { width: l }) } : undefined;

  return (
    <section className={`accueil accueil--${g.mode}`} inert={inerte || undefined}>
      <Scene g={g} className="scene--accueil">
        <Decor g={g} sorte={paysage ? 'accueil' : 'mur'} />
        <Centre g={g} className="accueil__cabine">
          {/* ── L'enseigne : une planche pendue à deux cordes ─────────────── */}
          <header className="a-enseigne" style={placer(60, 40, 520)}>
            <span className="a-enseigne__corde a-enseigne__corde--g" aria-hidden="true" />
            <span className="a-enseigne__corde a-enseigne__corde--d" aria-hidden="true" />
            <div className="a-enseigne__planche">
              <h1 className="a-enseigne__nom">Rythmotom</h1>
              <p className="a-enseigne__devise">
                Le carillon du village. La machine tient la basse, la mélodie est à vous&nbsp;:
                une note ratée ne sonne pas.
              </p>
            </div>
          </header>

          {/* ── Les quatre cloches : les quatre partitions ───────────────── */}
          <div className="a-cloches" role="radiogroup" aria-label="Les cloches : les morceaux du générateur">
            {REPERTOIRE.map((m, i) => {
              const c = g.cloches[i];
              const elue = i === choisie;
              const style = paysage && c !== undefined
                ? { left: c.x - g.ox, top: c.y - g.oy, width: c.l } : undefined;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={elue}
                  tabIndex={elue || (choisie < 0 && i === 0) ? 0 : -1}
                  className={`a-cloche ${elue ? 'a-cloche--elue' : ''}`.trim()}
                  style={style}
                  ref={(el) => { clochesRef.current[i] = el; }}
                  onClick={() => choisirCloche(i, true)}
                  onDoubleClick={onJouer}
                  aria-label={`${m.titre}, ${m.sousTitre}, ${m.tempoBpm} coups à la minute`}
                >
                  <span className="cloche">
                    <DessinCloche graine={40 + i} nom={nomCoule(m)} sous={`${m.sousTitre}`} />
                  </span>
                  <span className="a-cloche__plaque" aria-hidden="true">{m.titre}</span>
                </button>
              );
            })}
          </div>

          {/* ── Le pupitre : la feuille du morceau choisi ─────────────────── */}
          <div className="a-pupitre" style={placer(600, 330, 720)}>
            <div className="feuille">
              {epreuve.sorte === 'synthese' && <Portee morceau={epreuve.morceau} />}
              <h2 className="feuille__titre">{titreDe(epreuve)}</h2>
              <p className="feuille__ligne">
                {epreuve.sorte === 'synthese'
                  ? `${sousTitreDe(epreuve)} coups à la minute · ${minutes(dureeDe(epreuve))} s`
                  : `${sousTitreDe(epreuve)} · ${Math.round(tempoDe(epreuve))} coups à la minute · ${minutes(dureeDe(epreuve))} s`}
              </p>
              <p className="feuille__regle">
                {epreuve.sorte === 'synthese'
                  ? 'Une cloche du beffroi : une note ratée ne sonne pas.'
                  : 'Une bande du registre : rater assourdit la musique.'}
              </p>
              {epreuve.sorte === 'enregistrement' && (
                <div className="feuille__ecoute">
                  <Preecoute fichier={epreuve.piste.fichier} duree={dureeDe(epreuve)} volume={volume} />
                  {onEditer !== null && (
                    <button type="button" className="feuille__lien" onClick={onEditer}>Écrire la carte</button>
                  )}
                </div>
              )}

              {/*
                Le partage avec la machine, chiffré : le même mot ne recouvre pas
                le même effort d'un morceau à l'autre, le niveau si.
              */}
              <div className="partage" role="group" aria-label="Difficulté : le partage avec la machine">
                {DIFFICULTES.map((d) => {
                  const niveau = niveauDeLEpreuve(epreuve, d);
                  const identique = memeQueNormal(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      className={`partage__choix ${d === difficulte ? 'partage__choix--actif' : ''}`.trim()}
                      onClick={() => { clicMenu(); onDifficulte(d); }}
                      aria-pressed={d === difficulte}
                      aria-label={`${d}, niveau ${niveau ?? 'inconnu'}${identique ? ', identique à normal' : ''}`}
                    >
                      <span className="partage__nom">{PARTAGE[d].nom}</span>
                      <span className="partage__part">{PARTAGE[d].part}</span>
                      <span className="partage__niveau">{niveau ?? '—'}</span>
                      {identique && <span className="partage__meme">= Partager</span>}
                    </button>
                  );
                })}
              </div>

              <p className="feuille__lecture">
                {combien !== null
                  ? `${combien} notes à frapper · ${difficulte === DIFFICULTE.DIFFICILE
                    ? 'la machine se tait' : 'la machine joue le reste'}`
                  : `densité ${PARTAGE[difficulte].part} · la bande ne change pas`}
                {record !== undefined && (
                  <span className="feuille__record"> · record {record.rang} {record.points.toLocaleString('fr-FR')}</span>
                )}
              </p>

              <div className="feuille__vitesse">
                <span>Défilement</span>
                <button
                  type="button"
                  onClick={() => onReglage({ anticipation: anticipationDe(vitesseVoisine(-1)) })}
                  disabled={rangVitesse === 0}
                  aria-label="Ralentir"
                >
                  −
                </button>
                <output>×{vitesse.toFixed(2).replace(/0$/, '').replace('.', ',')}</output>
                <button
                  type="button"
                  onClick={() => onReglage({ anticipation: anticipationDe(vitesseVoisine(1)) })}
                  disabled={rangVitesse === VITESSES.length - 1}
                  aria-label="Accélérer"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* ── L'horloge : la latence ─────────────────────────────────────── */}
          <button
            type="button"
            className={`a-horloge ${cale ? 'a-horloge--calee' : ''}`.trim()}
            style={placer(1400, 60, 420)}
            onClick={onCalibrer}
          >
            {/* Pas à l'heure : les aiguilles sont de travers. */}
            <Cadran angle={cale ? 0 : 128} />
            <span className="a-horloge__texte">
              <b>{cale ? 'L’horloge est à l’heure' : 'L’horloge n’est pas à l’heure'}</b>
              <span>
                {cale
                  ? `Écart corrigé : ${Math.round(reglages.calibration.decalage * 1000)} ms. Régler à nouveau`
                  : 'Régler la latence avant de jouer : sans elle, le jugement est faux.'}
                {' '}<kbd>L</kbd>
              </span>
            </span>
          </button>

          {/* ── Le registre et les réglages, à gauche ─────────────────────── */}
          <button type="button" className="a-registre" style={placer(70, 420, 500)} onClick={() => setOuverte('registre')}>
            <span className="a-registre__cuir" aria-hidden="true">
              <b>Registre</b>
              <i>{ENREGISTREMENTS.length} bandes</i>
            </span>
            <span className="a-registre__texte">
              <b>Bandes et airs apportés</b>
              <span>{epreuve.sorte === 'enregistrement' ? `ouvert à « ${titreDe(epreuve)} »` : 'les enregistrements libres, vos fichiers'} <kbd>R</kbd></span>
            </span>
          </button>
          <button type="button" className="a-reglages" style={placer(70, 640, 500)} onClick={() => setOuverte('reglages')}>
            <span className="a-reglages__rouage" aria-hidden="true" />
            <span className="a-reglages__texte">
              <b>Réglages</b>
              <span>volume, rendu, crédits</span>
            </span>
          </button>
          <p className="a-aide" style={placer(70, 800, 500)}>
            <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd> ou les flèches. Au doigt, toute la colonne répond.
            Les cordes se <strong>tiennent</strong>, les languettes reliées se frappent <strong>à deux</strong>.
          </p>

          {/* ── La corde : on sonne ────────────────────────────────────────── */}
          <button type="button" className="a-corde" style={placer(1740, 0, 180)} onClick={onJouer}>
            <span className="a-corde__chanvre" aria-hidden="true" />
            <span className="a-corde__poignee" aria-hidden="true" />
            <span className="a-corde__mot">Sonner</span>
            <small className="a-corde__aide">Entrée · lancer l’air</small>
          </button>
        </Centre>
      </Scene>

      {ouverte === 'registre' && (
        <Fenetre titre="Le registre des bandes" onFermer={fermer} className="fenetre--registre">
          <p className="fenetre__texte">
            Trente-sept enregistrements libres. On ne peut pas retirer une ligne d’un enregistrement&nbsp;:
            ici, rater assourdit la musique. Sous chaque titre, son auteur, sa licence et la longueur de
            l’extrait joué (réencodé)&nbsp;; le nom mène à la page d’origine.
          </p>
          <ul className="registre__liste">
            {ENREGISTREMENTS.map((p) => ligne(epreuveEnregistree(p)))}
          </ul>

          {locales.length > 0 && (
            <>
              <h3 className="fenetre__section">Votre répertoire <span>{locales.length}</span></h3>
              <input
                type="search" className="registre__recherche" placeholder="Chercher un titre ou un recueil…"
                value={recherche} onChange={(e) => setRecherche(e.target.value)}
                aria-label="Chercher dans votre répertoire"
              />
              {trouvees.length === 0 ? (
                <p className="fenetre__texte">Rien ne correspond.</p>
              ) : (
                <ul className="registre__liste">
                  {trouvees.slice(0, LOCALES_MONTREES).map((l) => ligne(epreuveEnregistree(l)))}
                </ul>
              )}
            </>
          )}

          <h3 className="fenetre__section">Vos airs <span>analysés sur l’appareil</span></h3>
          {importes.length > 0 && (
            <ul className="registre__liste">
              {importes.map((i) => ligne(epreuveEnregistree(i.etiquette), () => onRetire(i.id)))}
            </ul>
          )}
          <Apport onImporte={onImporte} />
        </Fenetre>
      )}

      {ouverte === 'reglages' && (
        <Fenetre titre="Réglages" onFermer={fermer} className="fenetre--reglages">
          <label className="potard">
            <span className="potard__nom">Volume</span>
            <input
              type="range" min={0} max={1} step={0.05} value={volume}
              onChange={(e) => onVolume(Number(e.target.value))}
            />
            <output>{Math.round(volume * 100)}</output>
          </label>
          <ChoixQualite />
          <button type="button" className="fenetre__action" onClick={onCalibrer}>
            Latence&nbsp;: {cale ? `${Math.round(reglages.calibration.decalage * 1000)} ms` : 'à mesurer'}
          </button>
          {/*
            Le second réglage : l'œil. L'horloge règle le son et le jugement ;
            celui-ci avance ou retarde les seules languettes, pour un écran
            qui affiche en retard. Le jugement n'en sait rien.
          */}
          <label className="potard">
            <span className="potard__nom">Image</span>
            <input
              type="range" min={IMAGE_MIN} max={IMAGE_MAX} step={IMAGE_PAS} value={reglages.image}
              onChange={(e) => onReglage({ image: Number(e.target.value) })}
              aria-describedby="aide-image"
            />
            <output>{reglages.image > 0 ? '+' : ''}{reglages.image} ms</output>
          </label>
          <p className="potard__aide" id="aide-image">
            Si le verdict dit souvent «&nbsp;tard&nbsp;» alors que vous suivez les languettes des yeux,
            avancez-les (+). S’il dit «&nbsp;tôt&nbsp;», retardez-les (−). Le son n’est pas touché.
          </p>
          {/*
            Les crédits, en toutes lettres : la contrepartie des licences CC-BY.
            Les CC0 y figurent aussi — on ne prend pas le travail de quelqu'un
            sans dire son nom.
          */}
          <h3 className="fenetre__section">Les bandes sont de</h3>
          <ul className="credits">
            {LICENCES.map((l) => (
              <li key={l.auteur} className="credits__ligne">
                <span className="credits__auteur">{l.auteur}</span>
                <span className="credits__source">{l.source}</span>
                <a href={l.url} target="_blank" rel="noopener noreferrer" className="credits__lien">{l.nom}</a>
              </li>
            ))}
          </ul>
        </Fenetre>
      )}
    </section>
  );
}

/** Le palier de rendu : automatique, ou imposé par le joueur. */
function ChoixQualite() {
  const etat = useQualite();
  const choix: readonly Choix[] = ['auto', ...PALIERS];
  return (
    <fieldset className="qualite">
      <legend>Rendu</legend>
      <div className="qualite__choix">
        {choix.map((c) => (
          <button
            key={c} type="button" aria-pressed={etat.choix === c}
            className={`qualite__bouton ${etat.choix === c ? 'qualite__bouton--actif' : ''}`.trim()}
            onClick={() => qualite().choisir(c)}
          >
            {c === 'auto' ? 'Automatique' : NOMS[c]}
          </button>
        ))}
      </div>
      <p className="qualite__note">
        {etat.choix === 'auto' ? `En ce moment : ${NOMS[etat.palier]}. ` : ''}
        Le palier change la lumière et les éclats, jamais la forme ni la taille des notes.
        {etat.mouvement === 'reduit' ? ' Mouvement réduit : les cloches ne balancent pas.' : ''}
      </p>
    </fieldset>
  );
}

/** Les premières mesures de l'air, à l'encre, sur la feuille du pupitre. */
const LETTRE = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];

function Portee({ morceau }: { morceau: Morceau }) {
  const notes = morceau.melodie.notes.slice(0, 11);
  const premier = notes[0];
  const dernier = notes[notes.length - 1];
  if (premier === undefined || dernier === undefined) return null;
  const etendue = dernier.pas - premier.pas || 1;
  const bas = 74;
  const pas = 5;
  const mi4 = 2 + 7 * 4; // mi4 sur la ligne du bas
  const lignes = [0, 1, 2, 3, 4].map((i) => bas - i * 10);
  return (
    <svg className="portee" viewBox="0 0 300 96" aria-hidden="true">
      {lignes.map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} />)}
      <line x1="1" x2="1" y1={bas - 40} y2={bas} />
      <line x1="299" x2="299" y1={bas - 40} y2={bas} />
      {notes.map((n, i) => {
        const st = (LETTRE[n.midi % 12] as number) + 7 * (Math.floor(n.midi / 12) - 1);
        const y = bas - (st - mi4) * pas;
        const x = 22 + ((n.pas - premier.pas) / etendue) * 256;
        const sup: number[] = [];
        for (let ly = bas - 50; ly >= y; ly -= 10) sup.push(ly);
        return (
          <g key={i}>
            {sup.map((ly) => <line key={ly} x1={x - 9} x2={x + 9} y1={ly} y2={ly} />)}
            <ellipse className="portee__tete" cx={x} cy={y} rx="6" ry="4.4" transform={`rotate(-20 ${x} ${y})`} />
            {y < bas - 20
              ? <line className="portee__hampe" x1={x - 5.5} x2={x - 5.5} y1={y + 1} y2={y + 30} />
              : <line className="portee__hampe" x1={x + 5.5} x2={x + 5.5} y1={y - 1} y2={y - 30} />}
          </g>
        );
      })}
    </svg>
  );
}

/** Réexporté pour que `App` n'ait pas à connaître le moteur. */
export const dureeParDefaut = dureeMorceau;
