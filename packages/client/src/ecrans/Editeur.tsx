/**
 * L'éditeur de cartes.
 *
 * ─── POURQUOI IL EXISTE ─────────────────────────────────────────────────────
 *
 * Jusqu'ici, une carte ne pouvait venir que de l'analyse : le flux spectral
 * trouvait les attaques, la sculpture choisissait, les figures dessinaient. Cela
 * donne des cartes correctes et jamais des cartes *voulues* — une machine ne
 * sait pas qu'un passage mérite d'être vide, ni qu'un accent doit tomber à
 * contretemps parce que c'est la blague du morceau.
 *
 * ─── ON PART DE L'ANALYSE, ON NE PART PAS DE RIEN ───────────────────────────
 *
 * L'éditeur s'ouvre sur la carte analysée du morceau, pas sur une grille vide.
 * Écrire sept cents notes à la main est un travail de plusieurs heures ; en
 * déplacer trente est l'affaire de dix minutes, et c'est là que se gagne la
 * différence entre une carte de machine et une carte tenue.
 *
 * ─── CE QUI SORT D'ICI EST MARQUÉ ───────────────────────────────────────────
 *
 * Le fichier exporté porte `ecrite: true`, et le jeu le joue alors **tel
 * quel** : ni sculpture, ni figures, ni doubles ajoutées. Sans ce marqueur,
 * `repartirPiste` retaillerait la carte et le travail serait perdu au premier
 * lancement, sans que rien ne le signale.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import './editeur.css';

import {
  DIFFICULTE, DIFFICULTES, NB_VOIES, lireCarteJSON, type Difficulte,
} from '@rythmotom/engine';

import { Lecteur } from '../audio/lecteur.js';
import { Synthe } from '../audio/synthe.js';
import {
  allonger, basculer, dernierPas, depuisCarte, instantDu, noteA, pasDe, versFichier, vider,
  type Chantier,
} from '../lib/edition.js';
import { chargerCarte, type Etiquette } from '../pistes/index.js';
import { caseSous, dessinerEditeur, LIGNE_EDITEUR, type VueEditeur } from '../rendu/editeur.js';

/** Les zooms proposés, en pixels par seconde. */
const ECHELLES = [60, 90, 130, 180, 250, 340, 460, 620];

/**
 * L'écartement visé entre deux subdivisions, en pixels.
 *
 * Le zoom d'ouverture s'en déduit, parce qu'un réglage fixe ne peut pas
 * convenir à la fois à du techno à 120 et à du hardcore à 205 : au même zoom,
 * le second entasse ses pas sur treize pixels et devient illisible avant qu'on
 * ait touché quoi que ce soit.
 */
const ECART_VISE = 26;

/** Le rang d'échelle qui approche le mieux l'écartement visé. */
function echelleInitiale(tempoBpm: number, subdivision: number): number {
  const pas = 60 / tempoBpm / subdivision;
  const voulue = ECART_VISE / pas;
  return ECHELLES.reduce(
    (meilleur, e, i) => (Math.abs(e - voulue) < Math.abs((ECHELLES[meilleur] as number) - voulue)
      ? i : meilleur),
    0,
  );
}

/** Au-delà de ce déplacement, le geste est un défilement et non un clic. */
const SEUIL_GLISSEMENT = 6;

const minutes = (s: number): string =>
  `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

interface Props {
  readonly piste: Etiquette;
  readonly difficulte: Difficulte;
  readonly volume: number;
  readonly onQuitter: () => void;
}

/** Le geste en cours sur la piste. */
type Geste =
  | { readonly sorte: 'rien' }
  | { readonly sorte: 'attente'; readonly y0: number; readonly pas: number; readonly voie: number }
  | { readonly sorte: 'defile'; readonly y0: number; readonly position0: number }
  | { readonly sorte: 'allonge'; readonly pas: number; readonly voie: number };

export function Editeur({ piste, difficulte, volume, onQuitter }: Props) {
  const [chantier, setChantier] = useState<Chantier | null>(null);
  const [panne, setPanne] = useState<string | null>(null);
  const [joue, setJoue] = useState(false);
  const [position, setPosition] = useState(0);
  const [rangEchelle, setRangEchelle] = useState(3);
  const [metronome, setMetronome] = useState(true);
  const [survol, setSurvol] = useState<{ pas: number; voie: number } | null>(null);

  const toile = useRef<HTMLCanvasElement>(null);
  const fichier = useRef<HTMLInputElement>(null);
  const pile = useRef<Chantier[]>([]);
  const geste = useRef<Geste>({ sorte: 'rien' });
  /*
   * L'état vu par la boucle de dessin.
   *
   * Elle tourne soixante fois par seconde et ne peut pas dépendre de l'état
   * React, qui n'est à jour qu'au rendu suivant : le curseur traînerait d'une
   * image derrière le son, ce qui est exactement ce qu'un éditeur de rythme ne
   * peut pas se permettre.
   */
  const vif = useRef({
    chantier: null as Chantier | null,
    position: 0,
    joue: false,
    echelle: ECHELLES[3] as number,
    survol: null as { pas: number; voie: number } | null,
    metronome: true,
    lecteur: null as Lecteur | null,
    synthe: null as Synthe | null,
    ctx: null as AudioContext | null,
    prochainTemps: 0,
  });

  vif.current.chantier = chantier;
  vif.current.echelle = ECHELLES[rangEchelle] as number;
  vif.current.survol = survol;
  vif.current.metronome = metronome;

  /** Enregistre l'état courant avant de le changer, pour pouvoir revenir. */
  const modifier = useCallback((suite: (c: Chantier) => Chantier) => {
    setChantier((c) => {
      if (c === null) return c;
      pile.current = [...pile.current.slice(-49), c];
      return suite(c);
    });
  }, []);

  const annuler = useCallback(() => {
    const avant = pile.current.pop();
    if (avant !== undefined) setChantier(avant);
  }, []);

  // ─── Chargement : la carte analysée, puis l'audio ──────────────────────────
  useEffect(() => {
    let vivant = true;
    const AudioCtor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor === undefined) {
      setPanne('Ce navigateur ne sait pas produire de son.');
      return undefined;
    }
    const ctx = new AudioCtor();
    const lecteur = new Lecteur(ctx);
    const synthe = new Synthe(ctx);
    lecteur.reglerVolume(volume);
    synthe.reglerVolume(volume);
    vif.current.ctx = ctx;
    vif.current.lecteur = lecteur;
    vif.current.synthe = synthe;

    void (async () => {
      try {
        const carte = await chargerCarte(piste);
        const lue = lireCarteJSON(
          {
            id: carte.id,
            titre: carte.titre,
            tempoBpm: carte.tempoBpm,
            subdivision: carte.subdivision,
            offset: carte.offset,
            duree: carte.duree,
            ecrite: carte.ecrite === true,
            notes: carte.notes.map((n) => ({
              i: n.instant,
              p: n.pas,
              v: n.voie,
              ...(n.tenue ? { f: n.fin } : {}),
              force: n.force,
            })),
          },
          NB_VOIES,
        );
        if (!vivant) return;
        setChantier(depuisCarte(lue, difficulte));
        setRangEchelle(echelleInitiale(lue.tempoBpm, lue.subdivision));
        await lecteur.charger(piste.fichier);
      } catch (e) {
        if (vivant) setPanne(e instanceof Error ? e.message : 'chargement impossible');
      }
    })();

    return () => {
      vivant = false;
      lecteur.arreter();
      void ctx.close();
    };
  }, [piste, difficulte, volume]);

  // ─── La boucle de dessin ───────────────────────────────────────────────────
  useEffect(() => {
    let image = 0;
    const dessiner = () => {
      image = requestAnimationFrame(dessiner);
      const el = toile.current;
      const v = vif.current;
      if (el === null || v.chantier === null) return;

      if (v.joue && v.lecteur !== null) {
        const p = v.lecteur.position();
        v.position = p;
        // L'état React ne sert qu'à l'affichage du compteur : on le rafraîchit
        // par la boucle plutôt que par un minuteur, qui dériverait du son.
        setPosition(p);
        if (p >= v.chantier.duree) arreterLecture();
        battre(p);
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const largeur = el.clientWidth;
      const hauteur = el.clientHeight;
      if (el.width !== largeur * dpr || el.height !== hauteur * dpr) {
        el.width = largeur * dpr;
        el.height = hauteur * dpr;
      }
      const c = el.getContext('2d');
      if (c === null) return;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);

      const vue: VueEditeur = {
        largeur,
        hauteur,
        couleur: piste.couleur,
        position: v.position,
        echelle: v.echelle,
        chantier: v.chantier,
        survol: v.survol,
      };
      dessinerEditeur(c, vue);
    };
    image = requestAnimationFrame(dessiner);
    return () => cancelAnimationFrame(image);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [piste.couleur]);

  /**
   * Le métronome, programmé en avance.
   *
   * Un clic déclenché au moment où la boucle de dessin s'en aperçoit arriverait
   * avec le retard de l'image ; on les programme donc dans l'horloge audio, cent
   * millisecondes devant.
   */
  const battre = (p: number) => {
    const v = vif.current;
    if (!v.metronome || v.chantier === null || v.synthe === null || v.ctx === null) return;
    const temps = 60 / v.chantier.tempoBpm;
    const horizon = p + 0.12;
    while (v.prochainTemps < horizon) {
      const quand = v.ctx.currentTime + (v.prochainTemps - p);
      if (quand > v.ctx.currentTime) {
        const surMesure = Math.round((v.prochainTemps - v.chantier.offset) / temps) % 4 === 0;
        v.synthe.clic(quand, surMesure);
      }
      v.prochainTemps += temps;
    }
  };

  const arreterLecture = useCallback(() => {
    const v = vif.current;
    v.joue = false;
    setJoue(false);
    v.lecteur?.arreter();
  }, []);

  const lancerLecture = useCallback(() => {
    const v = vif.current;
    if (v.lecteur === null || v.ctx === null || v.chantier === null) return;
    void v.ctx.resume();
    const depuis = Math.max(0, Math.min(v.position, v.chantier.duree - 0.1));
    // Le métronome repart du temps qui suit l'entrée, sans quoi il rattraperait
    // tous ceux du début du morceau d'un coup.
    const temps = 60 / v.chantier.tempoBpm;
    v.prochainTemps = Math.ceil((depuis - v.chantier.offset) / temps) * temps + v.chantier.offset;
    v.position = depuis;
    v.joue = true;
    setJoue(true);
    v.lecteur.demarrer(v.ctx.currentTime + 0.05, depuis);
  }, []);

  const basculerLecture = useCallback(() => {
    if (vif.current.joue) arreterLecture();
    else lancerLecture();
  }, [arreterLecture, lancerLecture]);

  const allerA = useCallback((p: number) => {
    const v = vif.current;
    const borne = Math.max(0, Math.min(p, v.chantier?.duree ?? 0));
    v.position = borne;
    setPosition(borne);
    if (v.joue) { arreterLecture(); }
  }, [arreterLecture]);

  // ─── Le clavier ────────────────────────────────────────────────────────────
  useEffect(() => {
    const bas = (ev: KeyboardEvent) => {
      if (ev.key === ' ') { ev.preventDefault(); basculerLecture(); }
      else if (ev.key === 'Escape') onQuitter();
      else if (ev.key === 'Home') allerA(0);
      else if ((ev.key === 'z' || ev.key === 'Z') && (ev.metaKey || ev.ctrlKey)) {
        ev.preventDefault();
        annuler();
      }
    };
    window.addEventListener('keydown', bas);
    return () => window.removeEventListener('keydown', bas);
  }, [basculerLecture, onQuitter, allerA, annuler]);

  // ─── Les gestes sur la piste ───────────────────────────────────────────────
  const vueCourante = (el: HTMLCanvasElement): VueEditeur | null => {
    const v = vif.current;
    if (v.chantier === null) return null;
    return {
      largeur: el.clientWidth,
      hauteur: el.clientHeight,
      couleur: piste.couleur,
      position: v.position,
      echelle: v.echelle,
      chantier: v.chantier,
      survol: v.survol,
    };
  };

  const enfoncer = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const el = ev.currentTarget;
    const vue = vueCourante(el);
    if (vue === null) return;
    el.setPointerCapture(ev.pointerId);
    const r = el.getBoundingClientRect();
    const y = ev.clientY - r.top;
    const cible = caseSous(vue, ev.clientX - r.left, y);

    if (cible !== null && noteA(vue.chantier, cible.pas, cible.voie) !== undefined) {
      // Sur une note : le glissement l'allonge.
      geste.current = { sorte: 'allonge', pas: cible.pas, voie: cible.voie };
      return;
    }
    geste.current = cible === null
      ? { sorte: 'defile', y0: y, position0: vif.current.position }
      : { sorte: 'attente', y0: y, pas: cible.pas, voie: cible.voie };
  };

  const bouger = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const el = ev.currentTarget;
    const vue = vueCourante(el);
    if (vue === null) return;
    const r = el.getBoundingClientRect();
    const y = ev.clientY - r.top;
    const g = geste.current;

    if (g.sorte === 'rien' || g.sorte === 'attente') {
      setSurvol(caseSous(vue, ev.clientX - r.left, y));
    }

    if (g.sorte === 'attente' && Math.abs(y - g.y0) > SEUIL_GLISSEMENT) {
      // Le doigt part : c'était un défilement, pas une pose.
      geste.current = { sorte: 'defile', y0: g.y0, position0: vif.current.position };
      return;
    }

    if (geste.current.sorte === 'defile') {
      const d = geste.current as Extract<Geste, { sorte: 'defile' }>;
      allerA(d.position0 + (y - d.y0) / vue.echelle);
    } else if (g.sorte === 'allonge') {
      const cible = caseSous(vue, ev.clientX - r.left, y);
      if (cible !== null) {
        modifier((c) => allonger(c, g.pas, g.voie, Math.max(0, cible.pas - g.pas)));
      }
    }
  };

  const relacher = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const g = geste.current;
    geste.current = { sorte: 'rien' };
    if (g.sorte !== 'attente') return;
    const el = ev.currentTarget;
    const vue = vueCourante(el);
    if (vue === null) return;
    modifier((c) => basculer(c, g.pas, g.voie));
  };

  // ─── Entrer et sortir ──────────────────────────────────────────────────────
  const exporter = () => {
    if (chantier === null) return;
    const texte = `${JSON.stringify(versFichier(chantier), null, 2)}\n`;
    const url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = `${chantier.id}-${chantier.difficulte}.json`;
    lien.click();
    URL.revokeObjectURL(url);
  };

  const reprendre = async (f: File) => {
    try {
      const lue = lireCarteJSON(JSON.parse(await f.text()), NB_VOIES);
      pile.current = [];
      setChantier(depuisCarte(lue, difficulte));
    } catch (e) {
      setPanne(e instanceof Error ? e.message : 'fichier illisible');
    }
  };

  if (panne !== null) {
    return (
      <section className="ecran editeur">
        <p className="apport__echec">{panne}</p>
        <button type="button" className="hub-lien" onClick={onQuitter}>Retour</button>
      </section>
    );
  }

  if (chantier === null) {
    return (
      <section className="ecran editeur">
        <p className="editeur__attente mono">chargement de la carte…</p>
      </section>
    );
  }

  const fin = dernierPas(chantier);

  return (
    <section className="ecran editeur" style={{ ['--teinte' as string]: piste.couleur }}>
      <header className="editeur__haut">
        <button type="button" className="editeur__quitter" onClick={onQuitter}>← Retour</button>
        <span className="editeur__titre">{chantier.titre}</span>
        <span className="editeur__info mono">
          {Math.round(chantier.tempoBpm)} bpm · 1/{chantier.subdivision} · {chantier.notes.length} notes
        </span>
      </header>

      <canvas
        ref={toile}
        className="editeur__piste"
        onPointerDown={enfoncer}
        onPointerMove={bouger}
        onPointerUp={relacher}
        onPointerCancel={() => { geste.current = { sorte: 'rien' }; }}
        onPointerLeave={() => setSurvol(null)}
        onWheel={(ev) => allerA(vif.current.position - ev.deltaY / vif.current.echelle)}
      />

      <div className="transport">
        <button type="button" className="transport__bouton" onClick={() => allerA(0)} aria-label="Début">
          ⏮
        </button>
        <button
          type="button"
          className="transport__bouton transport__bouton--gros"
          onClick={basculerLecture}
          aria-label={joue ? 'Pause' : 'Lecture'}
        >
          {joue ? '⏸' : '▶'}
        </button>
        <output className="transport__temps mono">
          {minutes(position)} / {minutes(chantier.duree)}
        </output>
        <input
          type="range"
          className="transport__barre"
          min={0}
          max={Math.max(1, Math.round(chantier.duree))}
          step={0.1}
          value={Math.min(position, chantier.duree)}
          onChange={(e) => allerA(Number(e.target.value))}
          aria-label="Position dans le morceau"
        />
      </div>

      <div className="outils">
        <div className="outils__groupe">
          <span className="outils__nom">Zoom</span>
          <button
            type="button" className="vitesse__cran"
            onClick={() => setRangEchelle((r) => Math.max(0, r - 1))}
            disabled={rangEchelle === 0} aria-label="Dézoomer"
          >
            −
          </button>
          <button
            type="button" className="vitesse__cran"
            onClick={() => setRangEchelle((r) => Math.min(ECHELLES.length - 1, r + 1))}
            disabled={rangEchelle === ECHELLES.length - 1} aria-label="Zoomer"
          >
            +
          </button>
        </div>

        <label className="outils__bascule">
          <input
            type="checkbox"
            checked={metronome}
            onChange={(e) => setMetronome(e.target.checked)}
          />
          <span>Métronome</span>
        </label>

        <div className="outils__groupe">
          <span className="outils__nom">Niveau</span>
          {DIFFICULTES.map((d) => (
            <button
              key={d}
              type="button"
              className={`palier palier--${d} ${d === chantier.difficulte ? 'palier--actif' : ''}`}
              onClick={() => setChantier((c) => (c === null ? c : { ...c, difficulte: d }))}
              aria-pressed={d === chantier.difficulte}
            >
              <span className="palier__sigle">
                {d === DIFFICULTE.FACILE ? 'BASIC' : d === DIFFICULTE.NORMAL ? 'ADV' : 'EXP'}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="outils">
        <button type="button" className="editeur__action" onClick={annuler}>Annuler</button>
        <button
          type="button"
          className="editeur__action"
          onClick={() => modifier(vider)}
        >
          Tout effacer
        </button>
        <label className="editeur__action">
          Ouvrir un fichier
          <input
            ref={fichier}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f !== undefined) void reprendre(f);
              if (fichier.current !== null) fichier.current.value = '';
            }}
          />
        </label>
        <button type="button" className="editeur__action editeur__action--fort" onClick={exporter}>
          Exporter
        </button>
      </div>

      <p className="notice">
        Touchez une case pour poser ou retirer une note. Glissez depuis une note
        pour la <strong>tenir</strong>, deux notes sur le même pas font une
        <strong> double</strong>. Glissez ailleurs pour parcourir le morceau ;
        <kbd>espace</kbd> écoute. Le fichier exporté se joue <strong>tel
        quel</strong> — la machine n'y retouche rien.
      </p>
      <p className="editeur__pied mono">
        {fin} pas · ligne de frappe à {Math.round(LIGNE_EDITEUR * 100)} % ·
        {' '}dernier pas à {minutes(instantDu(chantier, fin))} ·
        {' '}pas de {(pasDe(chantier) * 1000).toFixed(0)} ms
      </p>
    </section>
  );
}
